import { safeFetch } from "../lib/httpClient.js";

export interface RawInventoryAsset {
  classid: string;
  instanceid?: string;
  amount?: string | number;
}

export interface RawInventoryDescription {
  classid: string;
  instanceid?: string;
  name?: string;
  market_name?: string;
  market_hash_name?: string;
  type?: string;
  icon_url?: string;
  icon_url_large?: string;
  name_color?: string;
  marketable?: number;
  tradable?: number;
  tags?: Array<{ category?: string; color?: string }>;
}

export interface RawInventoryPage {
  assets?: RawInventoryAsset[];
  descriptions?: RawInventoryDescription[];
  total_inventory_count?: number;
  more_items?: number | boolean;
  last_assetid?: string;
  success?: number;
}

export interface InventoryFetchResult {
  private?: boolean;
  failed?: boolean;
  attempts?: string[];
  data?: RawInventoryPage;
}

export const MARKET_PRICE_SOURCES: Record<number, string> = {
  730: "https://market.csgo.com/api/v2/prices/USD.json",
  570: "https://market.dota2.net/api/v2/prices/USD.json",
  440: "https://tf2.tm/api/v2/prices/USD.json",
  252490: "https://rust.tm/api/v2/prices/USD.json",
};

export async function fetchInventoryPage(
  steamId: string,
  appid: number,
  contextid: string,
  count: number,
  startAssetId: string,
): Promise<InventoryFetchResult> {
  let targetUrl =
    `https://steamcommunity.com/inventory/${encodeURIComponent(steamId)}/${appid}` +
    `/${encodeURIComponent(contextid)}?l=russian&count=${count}`;
  if (startAssetId) targetUrl += `&start_assetid=${encodeURIComponent(startAssetId)}`;

  const routes = [
    { name: "direct", url: targetUrl, unwrap: false },
    { name: "allorigins_raw", url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
    { name: "allorigins_get", url: `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`, unwrap: true },
    { name: "corsproxy", url: `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
  ];

  const diag: string[] = [];
  for (const rt of routes) {
    const res = await safeFetch(rt.url, {
      timeoutMs: 6000,
      headers: {
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.8",
      },
    });
    diag.push(`${rt.name}:${res.status}`);
    if (rt.name === "direct" && res.status === 403) return { private: true };
    if (!res.ok || !res.response) continue;

    try {
      let parsed: unknown = await res.response.json();
      if (rt.unwrap && parsed && typeof parsed === "object" && "contents" in parsed) {
        const contents = (parsed as { contents?: unknown }).contents;
        if (typeof contents === "string") parsed = JSON.parse(contents);
      }
      const page = parsed as RawInventoryPage;
      if (page && (Array.isArray(page.assets) || page.total_inventory_count === 0 || page.success === 1)) {
        return { data: page };
      }
    } catch {
      diag.push(`${rt.name}:parse_err`);
    }
  }
  return { failed: true, attempts: diag };
}

export async function fetchMarketPricesUsd(
  appid: number,
): Promise<Array<{ market_hash_name?: string; price?: string | number }> | null> {
  const srcUrl = MARKET_PRICE_SOURCES[appid];
  if (!srcUrl) return null;

  const res = await safeFetch(srcUrl, { timeoutMs: 7000 });
  if (!res.ok || !res.response) return null;
  try {
    const js = (await res.response.json()) as {
      items?: Array<{ market_hash_name?: string; price?: string | number }>;
    };
    return Array.isArray(js.items) ? js.items : [];
  } catch {
    return null;
  }
}

export interface ItemPriceOverviewRaw {
  success?: boolean;
  median_price?: string;
  lowest_price?: string;
  volume?: string;
}

export async function fetchItemPriceOverview(
  appid: number,
  name: string,
  steamCurrId: number,
): Promise<{ data: ItemPriceOverviewRaw | null; rateLimited: boolean }> {
  const targetUrl =
    `https://steamcommunity.com/market/priceoverview/` +
    `?appid=${appid}&currency=${steamCurrId}&market_hash_name=${encodeURIComponent(name)}`;

  const routes = [
    { url: targetUrl, unwrap: false },
    { url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
    { url: `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`, unwrap: true },
    { url: `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
  ];

  let anyRateLimited = false;
  for (const rt of routes) {
    const res = await safeFetch(rt.url, {
      timeoutMs: 5000,
      headers: { Accept: "application/json, text/plain, */*" },
    });
    if (res.rateLimited || res.status === 429) {
      anyRateLimited = true;
      continue;
    }
    if (!res.ok || !res.response) continue;

    try {
      let js: unknown = await res.response.json();
      if (rt.unwrap && js && typeof js === "object" && "contents" in js) {
        const contents = (js as { contents?: unknown }).contents;
        if (typeof contents === "string") js = JSON.parse(contents);
      }
      const parsed = js as ItemPriceOverviewRaw;
      if (parsed && typeof parsed.success === "boolean") {
        return { data: parsed, rateLimited: false };
      }
    } catch {
      // try next route
    }
  }
  return { data: null, rateLimited: anyRateLimited };
}
