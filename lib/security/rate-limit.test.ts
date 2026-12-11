import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimits } from "./rate-limit";

beforeEach(() => resetRateLimits());

describe("rate limiting", () => {
  it("mengizinkan sampai batas", () => {
    const now = 1_000_000;
    expect(checkRateLimit("login:u1", 3, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit("login:u1", 3, 60_000, now + 100).allowed).toBe(true);
    expect(checkRateLimit("login:u1", 3, 60_000, now + 200).allowed).toBe(true);
    const blocked = checkRateLimit("login:u1", 3, 60_000, now + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it("mengisi ulang setelah jendela berakhir", () => {
    const now = 1_000_000;
    checkRateLimit("ai:u1", 1, 1_000, now);
    expect(checkRateLimit("ai:u1", 1, 1_000, now + 500).allowed).toBe(false);
    expect(checkRateLimit("ai:u1", 1, 1_000, now + 1_100).allowed).toBe(true);
  });

  it("memisahkan kunci antar identitas", () => {
    expect(checkRateLimit("login:u1", 1, 60_000).allowed).toBe(true);
    expect(checkRateLimit("login:u2", 1, 60_000).allowed).toBe(true);
  });
});
