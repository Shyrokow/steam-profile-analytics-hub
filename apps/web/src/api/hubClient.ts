import type { BatchAppsResponse, PriceInfo } from "@steam-hub/shared";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export interface ProfileApiGame {
  appid: number;
  name: string;
  mins: number;
  mins2w: number;
  lastPlayed: number;
}

export interface ProfileApiResponse {
  steamId: string;
  nickname: string;
  avatarUrl: string;
  timecreated: number;
  games: ProfileApiGame[];
  error?: string;
}

export interface BatchPricesApiResponse {
  cc: string;
  currency?: string;
  prices: Record<string, PriceInfo>;
  rateLimited?: boolean;
}

export interface ReviewItem {
  text: string;
  up: boolean;
  hrs: number;
}

export interface ReviewsApiResponse {
  appid: number;
  ratingPct: number | null;
  reviews: ReviewItem[];
}

export interface AchievementsApiResponse {
  appid: number;
  total: number;
  unlocked: number;
  items: Array<{ t: number; n: string }>;
}

export interface BadgesApiResponse {
  level: number;
  xp: number;
  badges: Array<{ id: number; lvl: number; t: number; appid: number }>;
}

export interface InventoryApiResponse {
  appid: number;
  private?: boolean;
  rateLimited?: boolean;
  totalCount: number;
  loadedCount: number;
  loadedAssets: number;
  more: boolean;
  lastAssetId: string;
  items: Array<{
    appid: number;
    name: string;
    hashName: string;
    type: string;
    icon: string;
    color: string;
    marketable: boolean;
    tradable: boolean;
    count: number;
  }>;
}

export interface MarketPricesApiResponse {
  appid: number;
  currency: string;
  rate: number;
  count?: number;
  prices: Record<string, number>;
}

export interface ItemPriceApiResponse {
  appid: number;
  name: string;
  currency: string;
  price: number | null;
  volume?: string;
  rateLimited?: boolean;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  const text = await res.text();
  let data: (T & { error?: string }) | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as T & { error?: string };
    } catch {
      // non-JSON body (e.g. Vite proxy 500/502 while API restarts)
    }
  }
  if (!res.ok) {
    throw new Error(
      data?.error ?? `Сервер API временно недоступен (HTTP ${res.status}). Повторите запрос.`,
    );
  }
  if (data === null) {
    throw new Error("Пустой ответ от сервера API. Повторите запрос.");
  }
  return data;
}

export const hubClient = {
  fetchProfile(input: string): Promise<ProfileApiResponse> {
    return getJson<ProfileApiResponse>(`/api/profile?input=${encodeURIComponent(input)}`);
  },

  async fetchAppsBatch(appids: number[], cc: string): Promise<BatchAppsResponse> {
    const res = await fetch(`${API_BASE}/api/apps/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appids, cc }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as BatchAppsResponse;
  },

  fetchBatchPrices(appids: number[], cc: string): Promise<BatchPricesApiResponse> {
    return getJson<BatchPricesApiResponse>(
      `/api/batchprices?appids=${appids.join(",")}&cc=${encodeURIComponent(cc)}`,
    );
  },

  fetchReviews(appid: number): Promise<ReviewsApiResponse> {
    return getJson<ReviewsApiResponse>(`/api/reviews?appid=${appid}`);
  },

  fetchAchievements(steamId: string, appid: number): Promise<AchievementsApiResponse> {
    return getJson<AchievementsApiResponse>(
      `/api/achievements?steamid=${encodeURIComponent(steamId)}&appid=${appid}`,
    );
  },

  fetchBadges(steamId: string): Promise<BadgesApiResponse> {
    return getJson<BadgesApiResponse>(`/api/badges?steamid=${encodeURIComponent(steamId)}`);
  },

  fetchInventory(
    steamId: string,
    appid: number,
    startAssetId = "",
  ): Promise<InventoryApiResponse> {
    const qs = new URLSearchParams({ steamid: steamId, appid: String(appid) });
    if (startAssetId) qs.set("start_assetid", startAssetId);
    return getJson<InventoryApiResponse>(`/api/inventory?${qs.toString()}`);
  },

  fetchMarketPrices(appid: number, currency: string): Promise<MarketPricesApiResponse> {
    return getJson<MarketPricesApiResponse>(
      `/api/prices?appid=${appid}&currency=${encodeURIComponent(currency)}`,
    );
  },

  fetchItemPrice(appid: number, name: string, currency: string): Promise<ItemPriceApiResponse> {
    const qs = new URLSearchParams({
      appid: String(appid),
      name,
      currency,
    });
    return getJson<ItemPriceApiResponse>(`/api/itemprice?${qs.toString()}`);
  },

  fetchMoreLike(appid: number): Promise<{ appid: number; items: Array<{ appid: number; name: string }> }> {
    return getJson(`/api/morelike?appid=${appid}`);
  },

  fetchTagGames(tag: string): Promise<{ tag: string; items: Array<Record<string, unknown>> }> {
    return getJson(`/api/taggames?tag=${encodeURIComponent(tag)}`);
  },

  fetchDevGames(dev: string): Promise<{ dev: string; items: Array<{ appid: number; name: string; dev: string }> }> {
    return getJson(`/api/devgames?dev=${encodeURIComponent(dev)}`);
  },

  fetchWishlist(steamId: string): Promise<{ steamId: string; count: number; appids: number[] }> {
    return getJson(`/api/wishlist?steamid=${encodeURIComponent(steamId)}`);
  },
};
