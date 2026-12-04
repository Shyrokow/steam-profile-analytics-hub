import type { CurrencyCode, RegionConfig, RegionId } from "../types/profile.js";

export const REGIONS: Record<RegionId, RegionConfig> = {
  ua: { id: "ua", cc: "ua", currency: "UAH", symbol: "₴", prefix: false, rateFallback: 43.0, label: "🇺🇦 Украина (₴)" },
  us: { id: "us", cc: "us", currency: "USD", symbol: "$", prefix: true, rateFallback: 1.0, label: "🇺🇸 США ($)" },
  eu: { id: "eu", cc: "de", currency: "EUR", symbol: "€", prefix: false, rateFallback: 0.92, label: "🇪🇺 Европа (€)" },
  pl: { id: "pl", cc: "pl", currency: "PLN", symbol: "zł", prefix: false, rateFallback: 4.0, label: "🇵🇱 Польша (zł)" },
  kz: { id: "kz", cc: "kz", currency: "KZT", symbol: "₸", prefix: false, rateFallback: 495.0, label: "🇰🇿 Казахстан (₸)" },
};

export const REGION_IDS = Object.keys(REGIONS) as RegionId[];

export const CURRENCY_FALLBACK_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  UAH: 43.0,
  EUR: 0.92,
  PLN: 4.0,
  KZT: 495.0,
};

export const STEAM_MARKET_CURRENCY_IDS: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 3,
  PLN: 6,
  UAH: 18,
  KZT: 37,
};
