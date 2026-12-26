import { describe, it, expect, beforeEach, vi } from "vitest";
import { prisma, as, createUser, createHousehold } from "./helpers.js";

// No real AWS or OpenAI: S3 holds images in a Map, OpenAI returns a fixed answer.
const { objects, deleted, createResponse } = vi.hoisted(() => ({
  objects: new Map<string, Uint8Array>(),
  deleted: [] as string[],
  createResponse: vi.fn(async (..._args: unknown[]) => ({
    status: "completed",
    output_text: JSON.stringify({ isReceipt: true, name: "Shop", amount: 12.5, currency: "USD", date: null, categoryId: null, description: null }),
  })),
}));

vi.mock("@aws-sdk/client-s3", () => {
  class Command { constructor(public input: { Key: string }) {} }
  class HeadObjectCommand extends Command {}
  class GetObjectCommand extends Command {}
  class DeleteObjectCommand extends Command {}
  class PutObjectCommand extends Command {}
  class S3Client {
    async send(command: Command) {
      const key = command.input.Key;
      if (command instanceof DeleteObjectCommand) { deleted.push(key); objects.delete(key); return {}; }
      const bytes = objects.get(key);
      if (!bytes) throw Object.assign(new Error("missing"), { name: "NotFound" });
      if (command instanceof HeadObjectCommand) return { ContentLength: bytes.length };
      return { Body: { transformToByteArray: async () => bytes } };
    }
  }
  return { S3Client, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand, PutObjectCommand };
});
vi.mock("openai", () => ({
  default: class { responses = { create: createResponse }; },
}));

beforeEach(() => {
  objects.clear();
  deleted.length = 0;
  createResponse.mockReset();
});

let n = 0;
function putImage(householdId: number) {
  n += 1;
  const key = `receipts/${householdId}/00000000-0000-4000-8000-${String(n).padStart(12, "0")}.jpg`;
  objects.set(key, new Uint8Array([1, 2, 3]));
  return key;
}

async function setup() {
  const user = await createUser("Scanner");
  const h = await createHousehold("Home", user);
  return { user, h };
}

const analyze = (user: { id: number }, householdId: number, key: string) =>
  as(user).post(`/households/${householdId}/receipts/analyze`).send({ key });

describe("POST /households/:id/receipts/analyze, daily cap", () => {
  it("3 analyses succeed and are recorded; the 4th is 429, skips the model and still deletes the image", async () => {
    const { user, h } = await setup();
    for (let i = 0; i < 3; i++) {
      const res = await analyze(user, h.id, putImage(h.id));
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ isReceipt: true, name: "Shop", amount: 1250 });
    }
    expect(await prisma.receiptScan.count({ where: { userId: user.id } })).toBe(3);

    const key = putImage(h.id);
    const res = await analyze(user, h.id, key);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: "Daily receipt limit reached" });
    expect(createResponse).toHaveBeenCalledTimes(3);
    expect(deleted).toContain(key);
    expect(await prisma.receiptScan.count({ where: { userId: user.id } })).toBe(3);
  });

  it("a missing image (404) doesn't use up a scan", async () => {
    const { user, h } = await setup();
    const res = await analyze(user, h.id, `receipts/${h.id}/00000000-0000-4000-8000-999999999999.jpg`);
    expect(res.status).toBe(404);
    expect(await prisma.receiptScan.count()).toBe(0);
  });

  it.each([
    ["API failure", new Error("unavailable")],
    ["timeout", Object.assign(new Error("timeout"), { name: "APIConnectionTimeoutError" })],
    ["incomplete response", { status: "incomplete", output_text: "{}" }],
    ["invalid JSON", { status: "completed", output_text: "{" }],
    ["invalid structure", { status: "completed", output_text: "{}" }],
  ] as const)("refunds only the failed scan on %s", async (_, failure) => {
    const { user, h } = await setup();
    await analyze(user, h.id, putImage(h.id)).expect(200);
    const previous = await prisma.receiptScan.findMany();
    if (failure instanceof Error) createResponse.mockRejectedValueOnce(failure);
    else createResponse.mockResolvedValueOnce(failure);
    const key = putImage(h.id);
    await analyze(user, h.id, key).expect(502, { error: "Couldn't read the receipt" });
    expect(await prisma.receiptScan.findMany()).toEqual(previous);
    expect(deleted).toContain(key);
  });

  it("logs a refund failure without replacing the extraction error or skipping cleanup", async () => {
    const { user, h } = await setup();
    const key = putImage(h.id);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const refund = vi.spyOn(prisma.receiptScan, "deleteMany").mockRejectedValueOnce(new Error("offline"));
    try {
      createResponse.mockRejectedValueOnce(new Error("unavailable"));
      await analyze(user, h.id, key).expect(502, { error: "Couldn't read the receipt" });
      expect(log).toHaveBeenCalledWith("Receipt scan refund failed:", expect.any(Number), "Error");
      expect(deleted).toContain(key);
    } finally {
      refund.mockRestore();
      log.mockRestore();
    }
  });

  it("counts a completed non-receipt analysis", async () => {
    const { user, h } = await setup();
    createResponse.mockResolvedValueOnce({
      status: "completed",
      output_text: JSON.stringify({ isReceipt: false, name: null, amount: null, currency: null, date: null, categoryId: null, description: null }),
    });
    const res = await analyze(user, h.id, putImage(h.id));
    expect(res.status).toBe(200);
    expect(res.body.isReceipt).toBe(false);
    expect(await prisma.receiptScan.count()).toBe(1);
  });

  it("reserves the last slot until a concurrent failure refunds it", async () => {
    const { user, h } = await setup();
    const scan = () => analyze(user, h.id, putImage(h.id));
    await scan().expect(200);
    await scan().expect(200);
    const started = Promise.withResolvers<void>();
    const pending = Promise.withResolvers<never>();
    createResponse.mockImplementationOnce(() => {
      started.resolve();
      return pending.promise;
    });
    const failed = scan().then((res) => res.status);
    await started.promise;
    const blocked = await scan();
    pending.reject(new Error("unavailable"));
    expect(await failed).toBe(502);
    expect(blocked.status).toBe(429);
    await scan().expect(200);
    expect(await prisma.receiptScan.count()).toBe(3);
  });

  it("a premium user gets 10 analyses a day, also under concurrency", async () => {
    const { user, h } = await setup();
    await prisma.user.update({ where: { id: user.id }, data: { isPremium: true } });
    const keys = Array.from({ length: 12 }, () => putImage(h.id));
    const statuses = (await Promise.all(keys.map((k) => analyze(user, h.id, k)))).map((r) => r.status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(10);
    expect(statuses.filter((s) => s === 429)).toHaveLength(2);
    expect(await prisma.receiptScan.count({ where: { userId: user.id } })).toBe(10);
  });

  it("concurrent analyses: exactly 3 succeed, the rest are 429 (never 500)", async () => {
    const { user, h } = await setup();
    const keys = Array.from({ length: 6 }, () => putImage(h.id));
    const statuses = (await Promise.all(keys.map((k) => analyze(user, h.id, k)))).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 200, 200, 429, 429, 429]);
    expect(await prisma.receiptScan.count({ where: { userId: user.id } })).toBe(3);
    expect(deleted.sort()).toEqual([...keys].sort());
  });
});
