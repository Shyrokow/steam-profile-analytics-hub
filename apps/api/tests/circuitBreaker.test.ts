import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();

vi.mock("../src/lib/redisCache.js", () => ({
  redis: {
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    set: vi.fn(async (key: string, val: string) => {
      store.set(key, val);
      return "OK";
    }),
    incr: vi.fn(async (key: string) => {
      const next = Number(store.get(key) ?? "0") + 1;
      store.set(key, String(next));
      return next;
    }),
    expire: vi.fn(async () => 1),
  },
}));

import {
  checkAndConsumeQuota,
  isCircuitOpen,
  tripCircuit,
} from "../src/lib/circuitBreaker.js";

describe("circuitBreaker and Steam quota", () => {
  beforeEach(() => {
    store.clear();
  });

  it("opens circuit for a domain after tripCircuit (e.g., HTTP 429)", async () => {
    expect(await isCircuitOpen("steamcommunity.com")).toBe(false);

    await tripCircuit("steamcommunity.com", 60);
    expect(await isCircuitOpen("steamcommunity.com")).toBe(true);

    const check = await checkAndConsumeQuota("steamcommunity.com");
    expect(check.allowed).toBe(false);
    expect(check.reason).toBe("circuit_open");
  });

  it("allows non-Steam domains without consuming Steam quota", async () => {
    const res = await checkAndConsumeQuota("steamspy.com");
    expect(res.allowed).toBe(true);
    expect(store.size).toBe(0);
  });

  it("enforces per-minute Steam quota limit", async () => {
    for (let i = 0; i < 20; i++) {
      const res = await checkAndConsumeQuota("api.steampowered.com");
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkAndConsumeQuota("api.steampowered.com");
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("minute_limit");
  });
});
