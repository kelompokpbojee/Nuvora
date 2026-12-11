import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptServer,
  enqueue,
  flushQueue,
  overwriteServer,
  queueCounts,
  readQueue,
} from "./queue";

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
  clear() { this.data.clear(); }
}

beforeEach(() => {
  const storage = new MemoryStorage();
  vi.stubGlobal("window", {
    localStorage: storage,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  });
  vi.stubGlobal("navigator", { onLine: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const payload = {
  type: "expense" as const,
  amount: "25000",
  description: "Kopi offline",
  accountId: "acc-1",
  categoryId: null,
  occurredAt: "2026-06-01T05:00:00.000Z",
  paymentMethod: null,
  note: null,
  status: "completed" as const,
};

describe("antrean offline", () => {
  it("menyimpan dan membaca operasi", () => {
    const op = enqueue({ clientId: "c1", kind: "transaction.create", payload });
    expect(op.status).toBe("local");
    expect(readQueue()).toHaveLength(1);
    expect(queueCounts().pending).toBe(1);
  });

  it("menghapus operasi setelah tersinkronisasi", async () => {
    enqueue({ clientId: "c2", kind: "transaction.create", payload });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ clientId: "c2", status: "synced", id: "tx-1" }],
        serverTime: "2026-06-01T00:00:00.000Z",
      }),
    }));
    const result = await flushQueue();
    expect(result.synced).toBe(1);
    expect(readQueue()).toHaveLength(0);
  });

  it("menandai konflik dan dapat diselesaikan dengan versi server", async () => {
    enqueue({ clientId: "c3", kind: "transaction.create", payload });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ clientId: "c3", status: "conflict", error: "Duplikat", server: { id: "tx-2" } }],
        serverTime: "2026-06-01T00:00:00.000Z",
      }),
    }));
    await flushQueue();
    expect(readQueue()[0].status).toBe("conflict");
    expect(queueCounts().conflicts).toBe(1);
    acceptServer("c3");
    expect(readQueue()).toHaveLength(0);
  });

  it("mengizinkan penimpaan versi lokal", async () => {
    enqueue({ clientId: "c4", kind: "transaction.create", payload });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ clientId: "c4", status: "conflict", error: "Versi berbeda" }],
        serverTime: "2026-06-01T00:00:00.000Z",
      }),
    }));
    await flushQueue();
    overwriteServer("c4");
    expect(readQueue()[0].status).toBe("pending");
    expect(readQueue()[0].error).toBeUndefined();
  });

  it("menandai gagal saat jaringan bermasalah", async () => {
    enqueue({ clientId: "c5", kind: "transaction.create", payload });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
    const result = await flushQueue();
    expect(result.failed).toBe(1);
    expect(readQueue()[0].status).toBe("failed");
    expect(readQueue()[0].attempts).toBe(1);
  });

  it("tidak mengirim apa pun saat offline", async () => {
    enqueue({ clientId: "c6", kind: "transaction.create", payload });
    vi.stubGlobal("navigator", { onLine: false });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await flushQueue();
    expect(result.synced).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
