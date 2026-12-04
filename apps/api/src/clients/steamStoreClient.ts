import { safeFetchJson, safeFetchText } from "../lib/httpClient.js";
import type { SteamSearchJsonItem } from "../parsers/devSearchParser.js";

export interface StorePriceOverview {
  currency?: string;
  initial?: number;
  final?: number;
  discount_percent?: number;
}

export interface StoreAppDetailsData {
  name?: string;
  short_description?: string;
  is_free?: boolean;
  genres?: Array<{ description?: string }>;
  price_overview?: StorePriceOverview;
  developers?: string[];
  publishers?: string[];
  release_date?: { date?: string };
  screenshots?: Array<{ path_thumbnail?: string; path_full?: string }>;
}

interface StoreAppDetailsEntry {
  success?: boolean;
  data?: StoreAppDetailsData | unknown[];
}

export async function fetchStoreAppDetails(
  appid: number,
  cc: string,
): Promise<{ data: StoreAppDetailsData | null; rateLimited: boolean }> {
  const url = `https://store.steampowered.com/api/appdetails?appids=${appid}&cc=${encodeURIComponent(cc)}&l=russian`;
  const { data, rateLimited } = await safeFetchJson<Record<string, StoreAppDetailsEntry>>(url);
  const entry = data?.[String(appid)];
  if (!entry?.success || !entry.data || Array.isArray(entry.data)) {
    return { data: null, rateLimited };
  }
  return { data: entry.data, rateLimited };
}

export async function fetchStoreBatchPrices(
  appids: readonly number[],
  cc: string,
): Promise<{
  entries: Record<string, StoreAppDetailsEntry> | null;
  status: number;
  rateLimited: boolean;
}> {
  const url =
    `https://store.steampowered.com/api/appdetails` +
    `?appids=${appids.join(",")}&cc=${encodeURIComponent(cc)}&filters=price_overview`;
  const { data, status, rateLimited } = await safeFetchJson<Record<string, StoreAppDetailsEntry>>(url);
  return { entries: data, status, rateLimited };
}

export async function fetchMoreLikePageHtml(appid: number): Promise<string> {
  const targetUrl = `https://store.steampowered.com/recommended/morelike/app/${appid}/?l=russian`;
  const direct = await safeFetchText(targetUrl, { matureCookies: true, timeoutMs: 6000 });
  if (direct.text.includes("data-ds-appid")) return direct.text;

  const fallback = await safeFetchText(
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    { timeoutMs: 6000 },
  );
  return fallback.text || direct.text;
}

export async function fetchDevSearchHtml(dev: string): Promise<string> {
  const url =
    `https://store.steampowered.com/search/results/` +
    `?developer=${encodeURIComponent(dev)}&category1=998&infinite=1&l=russian`;
  const { data } = await safeFetchJson<{ results_html?: string }>(url, {
    matureCookies: true,
    timeoutMs: 6000,
  });
  return String(data?.results_html ?? "");
}

export async function fetchDevSearchJson(dev: string): Promise<SteamSearchJsonItem[]> {
  const url =
    `https://store.steampowered.com/search/results/` +
    `?developer=${encodeURIComponent(dev)}&category1=998&json=1&l=russian`;
  const { data } = await safeFetchJson<{ items?: SteamSearchJsonItem[] }>(url, {
    matureCookies: true,
    timeoutMs: 5500,
  });
  return Array.isArray(data?.items) ? data.items : [];
}
