import { CURRENCY_FALLBACK_RATES, type CurrencyCode } from "@steam-hub/shared";
import { safeFetchJson } from "./httpClient.js";
import { getCachedJson, setCachedJson } from "./redisCache.js";

interface ExchangeApiResponse {
  rates?: Record<string, number>;
}

const RATES_CACHE_KEY = "currency:usd_rates_v1";
const RATES_TTL_SEC = 6 * 60 * 60;

export function normalizeCurrency(raw?: string): CurrencyCode {
  const upper = String(raw ?? "UAH").toUpperCase();
  if (upper in CURRENCY_FALLBACK_RATES) {
    return upper as CurrencyCode;
  }
  return "UAH";
}

export async function getUsdRates(): Promise<Record<string, number>> {
  const cached = await getCachedJson<Record<string, number>>(RATES_CACHE_KEY);
  if (cached) return cached;

  const { data } = await safeFetchJson<ExchangeApiResponse>(
    "https://open.er-api.com/v6/latest/USD",
    { timeoutMs: 4000 },
  );

  if (data?.rates) {
    await setCachedJson(RATES_CACHE_KEY, data.rates, RATES_TTL_SEC);
    return data.rates;
  }
  return { ...CURRENCY_FALLBACK_RATES };
}

export async function getUsdRate(currency: CurrencyCode = "UAH"): Promise<number> {
  if (currency === "USD") return 1;
  const rates = await getUsdRates();
  const rate = Number(rates[currency]);
  if (Number.isFinite(rate) && rate > 0) return rate;
  return CURRENCY_FALLBACK_RATES[currency];
}

export function parseSteamPrice(str?: string | null): number | null {
  if (!str) return null;
  const cleaned = String(str).replace(/\s+/g, "").replace(/[^\d.,]/g, "");
  if (!cleaned) return null;
  const normalized =
    cleaned.includes(",") && !cleaned.includes(".")
      ? cleaned.replace(",", ".")
      : cleaned.replace(/,/g, "");
  const val = Number.parseFloat(normalized);
  return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
}

export function parseOwnersMin(ownersStr?: string | null): number {
  const m = String(ownersStr ?? "").match(/^([\d,]+)/);
  if (!m?.[1]) return 0;
  return Number(m[1].replace(/,/g, "")) || 0;
}
