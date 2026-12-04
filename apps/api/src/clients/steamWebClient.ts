import { loadEnv } from "../config/env.js";
import { safeFetchJson } from "../lib/httpClient.js";

const env = loadEnv();

interface VanityResponse {
  response?: { success?: number; steamid?: string };
}

export interface SteamPlayerRaw {
  personaname?: string;
  avatarfull?: string;
  avatarmedium?: string;
  timecreated?: number;
}

export interface SteamOwnedGameRaw {
  appid?: number;
  name?: string;
  playtime_forever?: number;
  playtime_2weeks?: number;
  rtime_last_played?: number;
}

export interface SteamAchievementRaw {
  achieved?: number;
  unlocktime?: number;
  name?: string;
  apiname?: string;
}

export interface SteamBadgeRaw {
  badgeid?: number;
  level?: number;
  completion_time?: number;
  appid?: number;
}

export interface SteamReviewRaw {
  review?: string;
  voted_up?: boolean;
  author?: {
    playtime_at_review?: number;
    playtime_forever?: number;
  };
}

export interface SteamReviewsApiResponse {
  total_positive?: number;
  total_reviews?: number;
  query_summary?: { total_positive?: number; total_reviews?: number };
  reviews?: SteamReviewRaw[];
}

export function getSteamApiKey(): string {
  return env.STEAM_API_KEY;
}

export async function resolveSteamId64(rawInput: string): Promise<string> {
  const s = rawInput.trim();
  const m64 = s.match(/(7656119\d{10})/);
  if (m64?.[1]) return m64[1];

  const mId = s.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  const vanity = (mId?.[1] ?? s).replace(/^\/+|\/+$/g, "");
  if (!vanity || !env.STEAM_API_KEY) return "";

  const url =
    `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/` +
    `?key=${encodeURIComponent(env.STEAM_API_KEY)}&vanityurl=${encodeURIComponent(vanity)}`;
  const { data } = await safeFetchJson<VanityResponse>(url);
  return data?.response?.success === 1 && data.response.steamid
    ? String(data.response.steamid)
    : "";
}

export async function fetchPlayerSummary(steamId: string): Promise<SteamPlayerRaw> {
  const url =
    `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/` +
    `?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamids=${encodeURIComponent(steamId)}`;
  const { data } = await safeFetchJson<{ response?: { players?: SteamPlayerRaw[] } }>(url);
  return data?.response?.players?.[0] ?? {};
}

export async function fetchOwnedGames(
  steamId: string,
): Promise<{ games: SteamOwnedGameRaw[]; status: number; rateLimited: boolean }> {
  const url =
    `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/` +
    `?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}` +
    `&include_appinfo=1&include_played_free_games=1&format=json`;
  const { data, status, rateLimited } = await safeFetchJson<{
    response?: { games?: SteamOwnedGameRaw[] };
  }>(url);
  return { games: data?.response?.games ?? [], status, rateLimited };
}

export async function fetchPlayerAchievements(
  steamId: string,
  appid: number,
): Promise<SteamAchievementRaw[] | null> {
  const url =
    `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/` +
    `?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}` +
    `&appid=${appid}&l=russian`;
  const { data } = await safeFetchJson<{
    playerstats?: { achievements?: SteamAchievementRaw[] };
  }>(url);
  return Array.isArray(data?.playerstats?.achievements)
    ? data.playerstats.achievements
    : null;
}

export async function fetchPlayerBadges(steamId: string): Promise<{
  level: number;
  xp: number;
  badges: SteamBadgeRaw[];
}> {
  const url =
    `https://api.steampowered.com/IPlayerService/GetBadges/v1/` +
    `?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}`;
  const { data } = await safeFetchJson<{
    response?: { player_level?: number; player_xp?: number; badges?: SteamBadgeRaw[] };
  }>(url);
  return {
    level: Number(data?.response?.player_level ?? 0),
    xp: Number(data?.response?.player_xp ?? 0),
    badges: data?.response?.badges ?? [],
  };
}

export async function fetchWishlist(steamId: string): Promise<number[]> {
  if (!env.STEAM_API_KEY) return [];
  const url =
    `https://api.steampowered.com/IWishlistService/GetWishlist/v1/` +
    `?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}`;
  const { data } = await safeFetchJson<{
    response?: { items?: Array<{ appid?: number }> };
  }>(url);
  const list = data?.response?.items ?? [];
  return list.map((x) => Number(x.appid ?? 0)).filter((n) => n > 0);
}

export async function fetchAppReviewsV1(
  appid: number,
  languages: string[],
  filterId: number,
  dayRange: number,
): Promise<SteamReviewsApiResponse | null> {
  const query: Record<string, unknown> = {
    appid,
    filter: filterId,
    languages,
    purchase_type: 1,
    num_per_page: 25,
    cursor: "*",
  };
  if (filterId === 0 && dayRange > 0) query.day_range = dayRange;

  const qs = new URLSearchParams({ input_json: JSON.stringify(query) });
  if (env.STEAM_API_KEY) qs.set("key", env.STEAM_API_KEY);

  const url = `https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?${qs.toString()}`;
  const { data } = await safeFetchJson<{ response?: SteamReviewsApiResponse } & SteamReviewsApiResponse>(url);
  if (!data) return null;
  return data.response ?? data;
}
