import { Redis } from "ioredis";
import { loadEnv } from "../config/env.js";

const env = loadEnv();

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 2,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on("error", () => {
  // Handled gracefully by callers; avoid unhandled error event crashes.
});

export async function checkRedisConnection(): Promise<boolean> {
  try {
    const res = await redis.ping();
    return res === "PONG";
  } catch {
    return false;
  }
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCachedJson(
  key: string,
  value: unknown,
  ttlSec: number,
): Promise<void> {
  if (ttlSec <= 0) return;
  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlSec);
  } catch {
    // Cache write failures are non-fatal.
  }
}

export async function disconnectRedis(): Promise<void> {
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
}
