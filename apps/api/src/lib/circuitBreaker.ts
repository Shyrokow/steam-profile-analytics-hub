import { loadEnv } from "../config/env.js";
import { redis } from "./redisCache.js";

const env = loadEnv();

const STEAM_DOMAINS = new Set([
  "api.steampowered.com",
  "store.steampowered.com",
  "steamcommunity.com",
]);

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getUtcMinuteKey(): string {
  return new Date().toISOString().slice(0, 16);
}

export function isSteamDomain(hostname: string): boolean {
  return STEAM_DOMAINS.has(hostname.toLowerCase());
}

export async function isCircuitOpen(domain: string): Promise<boolean> {
  try {
    const val = await redis.get(`cb:open:${domain}`);
    return val !== null;
  } catch {
    return false;
  }
}

export async function tripCircuit(
  domain: string,
  ttlSec = env.STEAM_CIRCUIT_BREAKER_SEC,
): Promise<void> {
  try {
    await redis.set(`cb:open:${domain}`, "1", "EX", ttlSec);
  } catch {
    // Non-fatal
  }
}

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: "circuit_open" | "minute_limit" | "day_limit";
  usedMin: number;
  usedDay: number;
}

export async function checkAndConsumeQuota(hostname: string): Promise<QuotaCheckResult> {
  if (await isCircuitOpen(hostname)) {
    return { allowed: false, reason: "circuit_open", usedMin: 0, usedDay: 0 };
  }

  if (!isSteamDomain(hostname)) {
    return { allowed: true, usedMin: 0, usedDay: 0 };
  }

  const minKey = `quota:steam:min:${getUtcMinuteKey()}`;
  const dayKey = `quota:steam:day:${getUtcDateKey()}`;

  try {
    const [usedMin, usedDay] = await Promise.all([
      redis.incr(minKey),
      redis.incr(dayKey),
    ]);

    if (usedMin === 1) await redis.expire(minKey, 120);
    if (usedDay === 1) await redis.expire(dayKey, 90000);

    if (usedMin > env.STEAM_MAX_REQ_PER_MIN) {
      return { allowed: false, reason: "minute_limit", usedMin, usedDay };
    }
    if (usedDay > env.STEAM_MAX_REQ_PER_DAY) {
      return { allowed: false, reason: "day_limit", usedMin, usedDay };
    }

    return { allowed: true, usedMin, usedDay };
  } catch {
    return { allowed: true, usedMin: 0, usedDay: 0 };
  }
}

export async function getSteamQuotaUsage(): Promise<{
  usedMin: number;
  usedDay: number;
  maxPerMin: number;
  maxPerDay: number;
}> {
  try {
    const [m, d] = await Promise.all([
      redis.get(`quota:steam:min:${getUtcMinuteKey()}`),
      redis.get(`quota:steam:day:${getUtcDateKey()}`),
    ]);
    return {
      usedMin: Number(m ?? 0),
      usedDay: Number(d ?? 0),
      maxPerMin: env.STEAM_MAX_REQ_PER_MIN,
      maxPerDay: env.STEAM_MAX_REQ_PER_DAY,
    };
  } catch {
    return {
      usedMin: 0,
      usedDay: 0,
      maxPerMin: env.STEAM_MAX_REQ_PER_MIN,
      maxPerDay: env.STEAM_MAX_REQ_PER_DAY,
    };
  }
}
