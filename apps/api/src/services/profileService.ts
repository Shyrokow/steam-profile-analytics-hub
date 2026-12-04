import {
  fetchOwnedGames,
  fetchPlayerAchievements,
  fetchPlayerBadges,
  fetchPlayerSummary,
  fetchWishlist,
  getSteamApiKey,
  resolveSteamId64,
} from "../clients/steamWebClient.js";
import { upsertProfileSnapshot } from "../db/profileRepo.js";
import { getCachedJson, setCachedJson } from "../lib/redisCache.js";

export interface ServiceResult<T> {
  status: number;
  body: T;
}

export async function getProfileService(rawInput: string): Promise<ServiceResult<unknown>> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { status: 400, body: { error: "Укажите SteamID64, ник или ссылку на профиль." } };
  }
  if (!getSteamApiKey()) {
    return { status: 500, body: { error: "На сервере не настроен секрет STEAM_API_KEY." } };
  }

  const cacheKey = `profile:v1:${trimmed.toLowerCase()}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return { status: 200, body: cached };

  const steamId = await resolveSteamId64(trimmed);
  if (!steamId) {
    return { status: 404, body: { error: "Профиль не найден. Проверьте SteamID64 или ссылку." } };
  }

  const [player, owned] = await Promise.all([
    fetchPlayerSummary(steamId),
    fetchOwnedGames(steamId),
  ]);

  if (owned.rateLimited) {
    return { status: 429, body: { error: "Превышен лимит запросов к Steam API. Попробуйте чуть позже.", rateLimited: true } };
  }
  if (owned.status !== 200) {
    return { status: 502, body: { error: `Ошибка Steam Web API: HTTP ${owned.status}` } };
  }

  if (owned.games.length === 0) {
    return {
      status: 403,
      body: {
        error: "Steam вернул 0 игр. Убедитесь, что в настройках приватности Steam раздел «Сведения об играх» открыт для всех.",
      },
    };
  }

  const games = owned.games
    .filter((g) => (g.appid ?? 0) > 0)
    .map((g) => ({
      appid: Number(g.appid),
      name: String(g.name ?? `App ${g.appid}`).trim(),
      mins: Number(g.playtime_forever ?? 0),
      mins2w: Number(g.playtime_2weeks ?? 0),
      lastPlayed: Number(g.rtime_last_played ?? 0),
    }))
    .sort((a, b) => b.mins - a.mins);

  const payload = {
    steamId,
    nickname: player.personaname ?? `Player ${steamId.slice(-6)}`,
    avatarUrl: player.avatarfull ?? player.avatarmedium ?? "",
    timecreated: Number(player.timecreated ?? 0),
    games,
  };

  await setCachedJson(cacheKey, payload, 600);

  const totalHours = Math.round((games.reduce((sum, g) => sum + g.mins, 0) / 60) * 10) / 10;
  upsertProfileSnapshot({
    steamId,
    nickname: payload.nickname,
    avatarUrl: payload.avatarUrl,
    gamesCount: games.length,
    totalHours,
    accountValueUsd: 0,
    perfectGames: 0,
  }).catch(() => {});

  return { status: 200, body: payload };
}

export async function getAchievementsService(
  steamId: string,
  appid: number,
): Promise<ServiceResult<unknown>> {
  if (!getSteamApiKey()) {
    return { status: 500, body: { error: "STEAM_API_KEY not configured" } };
  }

  const cacheKey = `ach:v1:${steamId}:${appid}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return { status: 200, body: cached };

  const list = await fetchPlayerAchievements(steamId, appid);
  if (!list) {
    const empty = { appid, total: 0, unlocked: 0, items: [] };
    await setCachedJson(cacheKey, empty, 3600);
    return { status: 200, body: empty };
  }

  const items: Array<{ t: number; n: string }> = [];
  for (const a of list) {
    if (a.achieved === 1 && Number(a.unlocktime) > 0) {
      items.push({
        t: Number(a.unlocktime),
        n: String(a.name ?? a.apiname ?? "Достижение").trim(),
      });
    }
  }

  const body = { appid, total: list.length, unlocked: items.length, items };
  await setCachedJson(cacheKey, body, 86400);
  return { status: 200, body };
}

export async function getBadgesService(steamId: string): Promise<ServiceResult<unknown>> {
  if (!getSteamApiKey()) {
    return { status: 500, body: { error: "STEAM_API_KEY not configured" } };
  }

  const cacheKey = `badges:v1:${steamId}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return { status: 200, body: cached };

  const resp = await fetchPlayerBadges(steamId);
  const badges = resp.badges
    .filter((b) => Number(b.completion_time) > 0)
    .map((b) => ({
      id: Number(b.badgeid ?? 0),
      lvl: Number(b.level ?? 1),
      t: Number(b.completion_time),
      appid: Number(b.appid ?? 0),
    }));

  const body = { level: resp.level, xp: resp.xp, badges };
  await setCachedJson(cacheKey, body, 3600);
  return { status: 200, body };
}

export async function getWishlistService(steamId: string): Promise<ServiceResult<unknown>> {
  const cacheKey = `wishlist:v1:${steamId}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return { status: 200, body: cached };

  const appids = await fetchWishlist(steamId);
  const body = { steamId, count: appids.length, appids };
  await setCachedJson(cacheKey, body, 900);
  return { status: 200, body };
}
