import { STEAM_MARKET_CURRENCY_IDS } from "@steam-hub/shared";
import {
  fetchInventoryPage,
  fetchItemPriceOverview,
  fetchMarketPricesUsd,
  MARKET_PRICE_SOURCES,
  type RawInventoryAsset,
  type RawInventoryDescription,
} from "../clients/marketClient.js";
import { prisma } from "../db/prisma.js";
import { getUsdRate, normalizeCurrency, parseSteamPrice } from "../lib/currency.js";
import { getCachedJson, setCachedJson } from "../lib/redisCache.js";

export async function getInventoryService(
  steamId: string,
  appid: number,
  contextid: string,
  initialStartAssetId: string,
) {
  const cacheKey = `inv:v1:${steamId}:${appid}:${contextid}:${initialStartAssetId || "first"}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return cached;

  const pageSize = appid === 753 ? 75 : 100;
  const maxPages = appid === 753 ? 3 : 2;
  const allAssets: RawInventoryAsset[] = [];
  const descMap = new Map<string, RawInventoryDescription>();
  let startAssetId = initialStartAssetId;
  let totalInventoryCount = 0;
  let moreItems = false;
  let partialError = false;

  for (let page = 0; page < maxPages; page++) {
    const res = await fetchInventoryPage(steamId, appid, contextid, pageSize, startAssetId);
    if (res.private) {
      const body = {
        appid, private: true, totalCount: 0, loadedCount: 0,
        loadedAssets: 0, more: false, lastAssetId: "", items: [],
      };
      await setCachedJson(cacheKey, body, 300);
      return body;
    }
    if (res.failed || !res.data) {
      if (page === 0) {
        return {
          appid, rateLimited: true, attempts: res.attempts ?? [],
          totalCount: 0, loadedCount: 0, loadedAssets: 0,
          more: Boolean(initialStartAssetId), lastAssetId: initialStartAssetId, items: [],
        };
      }
      partialError = true;
      moreItems = Boolean(startAssetId);
      break;
    }

    const js = res.data;
    if (js.total_inventory_count != null) totalInventoryCount = Number(js.total_inventory_count);
    for (const d of js.descriptions ?? []) {
      descMap.set(`${d.classid}_${d.instanceid ?? "0"}`, d);
    }
    for (const a of js.assets ?? []) allAssets.push(a);

    moreItems = Boolean(js.more_items && js.last_assetid);
    if (!moreItems) {
      startAssetId = "";
      break;
    }
    startAssetId = String(js.last_assetid ?? "");
  }

  if (allAssets.length === 0 || descMap.size === 0) {
    const body = {
      appid, totalCount: totalInventoryCount, loadedCount: 0,
      loadedAssets: 0, more: false, lastAssetId: "", items: [],
    };
    await setCachedJson(cacheKey, body, 600);
    return body;
  }

  const grouped = new Map<string, {
    appid: number; name: string; hashName: string; type: string;
    icon: string; color: string; marketable: boolean; tradable: boolean; count: number;
  }>();

  for (const a of allAssets) {
    const key = `${a.classid}_${a.instanceid ?? "0"}`;
    const d = descMap.get(key);
    if (!d) continue;
    const hashName = String(d.market_hash_name ?? d.market_name ?? d.name ?? "").trim();
    const groupKey = hashName || key;
    const amt = Math.max(1, Number(a.amount ?? 1));

    const existing = grouped.get(groupKey);
    if (existing) {
      existing.count += amt;
    } else {
      const rarityTag = (d.tags ?? []).find(
        (t) => t.category === "Rarity" || t.category === "Quality" || t.category === "item_class",
      );
      const colorHex = (rarityTag?.color ?? d.name_color ?? "").replace(/^#/, "");
      grouped.set(groupKey, {
        appid,
        name: String(d.name ?? hashName).trim(),
        hashName,
        type: String(d.type ?? "").trim(),
        icon: String(d.icon_url_large ?? d.icon_url ?? ""),
        color: colorHex ? `#${colorHex}` : "",
        marketable: Boolean(d.marketable),
        tradable: Boolean(d.tradable),
        count: amt,
      });
    }
  }

  const items = Array.from(grouped.values());
  const loadedCount = items.reduce((s, x) => s + x.count, 0);
  const body = {
    appid,
    totalCount: Math.max(allAssets.length, totalInventoryCount),
    loadedCount,
    loadedAssets: allAssets.length,
    more: moreItems,
    lastAssetId: moreItems ? startAssetId : "",
    items,
  };

  if (!partialError) await setCachedJson(cacheKey, body, 1800);
  return body;
}

export async function getMarketPricesService(appid: number, rawCurrency?: string) {
  const currency = normalizeCurrency(rawCurrency);
  const rate = await getUsdRate(currency);
  if (!MARKET_PRICE_SOURCES[appid]) {
    return { appid, currency, rate, prices: {} };
  }

  const cacheKey = `market_prices:v1:${appid}:${currency}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return cached;

  const dbRows = await prisma.marketPrice.findMany({ where: { appid } });
  const prices: Record<string, number> = {};

  if (dbRows.length > 0) {
    for (const row of dbRows) {
      prices[row.marketHashName] = Math.round(row.priceUsd * rate * 100) / 100;
    }
  } else {
    const live = await fetchMarketPricesUsd(appid);
    for (const it of live ?? []) {
      const usd = Number(it.price ?? 0);
      if (it.market_hash_name && usd > 0) {
        prices[it.market_hash_name] = Math.round(usd * rate * 100) / 100;
      }
    }
  }

  const body = { appid, currency, rate, count: Object.keys(prices).length, prices };
  if (Object.keys(prices).length > 0) await setCachedJson(cacheKey, body, 43200);
  return body;
}

export async function getItemPriceService(appid: number, name: string, rawCurr?: string) {
  const upper = String(rawCurr ?? "UAH").toUpperCase();
  const steamCurrId =
    STEAM_MARKET_CURRENCY_IDS[upper as keyof typeof STEAM_MARKET_CURRENCY_IDS] ??
    (Number(upper) > 0 ? Number(upper) : 18);

  const cacheKey = `itemprice:v1:${appid}:${upper}:${name}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return cached;

  const { data, rateLimited } = await fetchItemPriceOverview(appid, name, steamCurrId);
  if (data?.success) {
    const price = parseSteamPrice(data.median_price) ?? parseSteamPrice(data.lowest_price);
    const body = { appid, name, currency: upper, price, volume: data.volume ?? "" };
    await setCachedJson(cacheKey, body, 86400);
    return body;
  }
  if (data && data.success === false) {
    const body = { appid, name, currency: upper, price: null };
    await setCachedJson(cacheKey, body, 3600);
    return body;
  }

  return { appid, name, currency: upper, price: null, rateLimited };
}
