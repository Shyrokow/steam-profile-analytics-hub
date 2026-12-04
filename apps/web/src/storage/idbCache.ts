import { del, entries, get, set } from "idb-keyval";

interface CacheEnvelope<T> {
  data: T;
  expiresAt: number;
}

export async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const entry = await get<CacheEnvelope<T>>(key);
    if (!entry) return null;
    if (entry.expiresAt > 0 && Date.now() > entry.expiresAt) {
      await del(key);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

export async function idbSet<T>(key: string, data: T, ttlMs: number): Promise<void> {
  try {
    const envelope: CacheEnvelope<T> = {
      data,
      expiresAt: ttlMs > 0 ? Date.now() + ttlMs : 0,
    };
    await set(key, envelope);
  } catch {
    // Non-fatal in private browsing or restricted storage
  }
}

export async function idbDelete(key: string): Promise<void> {
  try {
    await del(key);
  } catch {
    // Non-fatal
  }
}

export async function cleanupExpiredIdbCache(): Promise<number> {
  let removed = 0;
  try {
    const now = Date.now();
    const all = await entries<string, CacheEnvelope<unknown>>();
    for (const [key, val] of all) {
      if (val && typeof val.expiresAt === "number" && val.expiresAt > 0 && now > val.expiresAt) {
        await del(key);
        removed++;
      }
    }
  } catch {
    // Non-fatal
  }
  return removed;
}
