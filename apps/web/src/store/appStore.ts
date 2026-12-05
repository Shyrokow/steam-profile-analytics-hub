import {
  GENRE_PALETTE,
  REGIONS,
  assignTier,
  classifyGenre,
  generateChemicalSymbols,
  type AppMeta,
  type GenreName,
  type PriceInfo,
  type RegionConfig,
  type RegionId,
  type TierRank,
} from "@steam-hub/shared";
import { hubClient, type ReviewItem } from "../api/hubClient.js";
import { idbGet, idbSet } from "../storage/idbCache.js";
import { formatPlaytime } from "../utils/format.js";
import type { TabId } from "../views/types.js";

const THEME_KEY = "steam_hub_theme_v2";
const LAST_ID_KEY = "steam_hub_last_id_v1";
const REGION_KEY = "steam_hub_region_v1";
const META_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PRICE_TTL_MS = 24 * 60 * 60 * 1000;

export interface ClientGame {
  rank: number;
  appid: number;
  name: string;
  shortName: string;
  symbol: string;
  mins: number;
  mins2w: number;
  hours: number;
  lastPlayed: number;
  prettyTime: string;
  tier: TierRank;
  genre: GenreName;
  color: string;
  tags: string[];
  tagsObj: Record<string, number> | null;
  desc: string;
  price: number | null;
  priceInitial: number | null;
  priceFinal: number | null;
  batchPriceDone: boolean;
  priceStatus: string;
  rating: number | null;
  dev: string;
  year: number | null;
  shots: string[];
  reviews: ReviewItem[];
  avgMins: number;
  medMins: number;
  owners: string;
  metaDone: boolean;
}

export interface ClientGenreStat {
  name: GenreName;
  color: string;
  hours: number;
  total: number;
  played: number;
  unplayed: number;
  pct: number;
}

export interface StatusInfo {
  text: string;
  pct: number;
}

export type ThemeMode = "dark" | "light";

export interface AppState {
  steamId: string;
  nickname: string;
  avatarUrl: string;
  timecreated: number;
  region: RegionId;
  games: ClientGame[];
  genres: ClientGenreStat[];
  theme: ThemeMode;
  activeTab: TabId;
  metaLoaded: number;
  metaTotal: number;
  loading: boolean;
  error: string;
  status: StatusInfo;
}

export type StoreEvent =
  | { type: "profile_loaded" }
  | { type: "data_updated" }
  | { type: "region_changed"; region: RegionConfig }
  | { type: "theme_changed"; theme: ThemeMode }
  | { type: "tab_changed"; tab: TabId }
  | { type: "ui_changed" };

type StoreListener = (event: StoreEvent, state: AppState) => void;

const listeners = new Set<StoreListener>();
let loadSessionId = 0;
let priceSessionId = 0;

export const appState: AppState = {
  steamId: "",
  nickname: "",
  avatarUrl: "",
  timecreated: 0,
  region: "ua",
  games: [],
  genres: [],
  theme: "dark",
  activeTab: "infographic",
  metaLoaded: 0,
  metaTotal: 0,
  loading: false,
  error: "",
  status: { text: "", pct: 0 },
};

function emit(event: StoreEvent): void {
  for (const fn of listeners) fn(event, appState);
}

export function subscribeStore(listener: StoreListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRegionConfig(): RegionConfig {
  return REGIONS[appState.region];
}

export function getLastSavedSteamId(): string {
  try {
    return localStorage.getItem(LAST_ID_KEY) ?? "";
  } catch {
    return "";
  }
}

export function initSavedPreferences(): void {
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    appState.theme = savedTheme === "light" ? "light" : "dark";
    const savedRegion = localStorage.getItem(REGION_KEY) as RegionId | null;
    if (savedRegion && savedRegion in REGIONS) appState.region = savedRegion;
  } catch {
    // defaults remain
  }
}

function recomputeGenres(): void {
  const map = new Map<GenreName, Omit<ClientGenreStat, "pct">>();
  let totalH = 0;
  for (const g of appState.games) {
    totalH += g.hours;
    const existing = map.get(g.genre);
    if (existing) {
      existing.hours += g.hours;
      existing.total += 1;
      if (g.mins > 0) existing.played += 1;
      else existing.unplayed += 1;
    } else {
      map.set(g.genre, {
        name: g.genre,
        color: g.color,
        hours: g.hours,
        total: 1,
        played: g.mins > 0 ? 1 : 0,
        unplayed: g.mins > 0 ? 0 : 1,
      });
    }
  }
  appState.genres = Array.from(map.values())
    .map((r) => ({
      ...r,
      hours: Math.round(r.hours * 10) / 10,
      pct: totalH > 0 ? Math.round((r.hours / totalH) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.hours - a.hours);
}

function applyPriceToGame(g: ClientGame, bp: PriceInfo): void {
  const init = Number(bp.initial || bp.final || 0);
  const fin = Number(bp.final || 0);
  g.priceInitial = init;
  g.priceFinal = fin;
  g.price = fin;
  g.priceStatus = init > 0 || fin > 0 ? "Платная" : "Бесплатно";
  g.batchPriceDone = true;
}

function applyMetaToGame(g: ClientGame, meta: AppMeta): void {
  const genre = classifyGenre(meta.tags, meta.storeGenres);
  g.genre = genre;
  g.color = GENRE_PALETTE[genre];
  g.tagsObj = meta.tags;
  g.tags = Object.entries(meta.tags)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k]) => k);
  if (meta.desc) g.desc = meta.desc;
  if (meta.dev) g.dev = meta.dev;
  if (meta.releaseYear) g.year = meta.releaseYear;
  if (meta.shots.length > 0) g.shots = meta.shots;
  g.avgMins = meta.avgMins;
  g.medMins = meta.medMins;
  if (meta.owners) g.owners = meta.owners;
  if (meta.rating != null && g.rating == null) g.rating = meta.rating;
  if (!g.batchPriceDone && meta.price) applyPriceToGame(g, meta.price);
  g.metaDone = true;
}

async function enrichMetadataViaBatch(sessionId: number): Promise<void> {
  const targets = appState.games.filter((g) => g.mins > 0).slice(0, 60);
  appState.metaTotal = targets.length;
  appState.metaLoaded = 0;
  if (targets.length === 0) {
    appState.status = { text: "", pct: 0 };
    emit({ type: "ui_changed" });
    return;
  }

  const missing: ClientGame[] = [];
  await Promise.all(
    targets.map(async (g) => {
      const cached = await idbGet<AppMeta>(`meta_v2:${g.appid}`);
      if (cached) {
        applyMetaToGame(g, cached);
        appState.metaLoaded++;
      } else {
        missing.push(g);
      }
    }),
  );

  recomputeGenres();
  emit({ type: "data_updated" });

  if (missing.length === 0 || sessionId !== loadSessionId) {
    appState.status = { text: "", pct: 100 };
    emit({ type: "ui_changed" });
    return;
  }

  appState.status = {
    text: `Пакетная загрузка жанров и статистики (${appState.metaLoaded} / ${appState.metaTotal})...`,
    pct: Math.max(15, Math.round((appState.metaLoaded / appState.metaTotal) * 100)),
  };
  emit({ type: "ui_changed" });

  try {
    const cc = getRegionConfig().cc;
    const batch = await hubClient.fetchAppsBatch(
      missing.map((g) => g.appid),
      cc,
    );
    if (sessionId !== loadSessionId) return;

    for (const g of missing) {
      const meta = batch.apps[g.appid];
      if (meta) {
        applyMetaToGame(g, meta);
        void idbSet(`meta_v2:${g.appid}`, meta, META_TTL_MS);
      }
      const price = batch.prices[g.appid];
      if (price) applyPriceToGame(g, price);
      appState.metaLoaded++;
    }
    recomputeGenres();
    emit({ type: "data_updated" });
  } catch {
    // Non-fatal; partial data remains usable
  } finally {
    if (sessionId === loadSessionId) {
      appState.status = { text: "", pct: 100 };
      emit({ type: "ui_changed" });
    }
  }
}

export async function enrichPricesInBackground(sessionId = loadSessionId): Promise<void> {
  const myPriceSess = ++priceSessionId;
  const cc = getRegionConfig().cc;
  const cacheKey = `prices_v2:${cc}`;
  const priceMap = (await idbGet<Record<string, PriceInfo>>(cacheKey)) ?? {};
  const missing: number[] = [];

  for (const g of appState.games) {
    const bp = priceMap[String(g.appid)];
    if (bp) applyPriceToGame(g, bp);
    else missing.push(g.appid);
  }

  if (sessionId === loadSessionId && myPriceSess === priceSessionId) {
    emit({ type: "data_updated" });
  }
  if (missing.length === 0) return;

  let dirty = false;
  for (let i = 0; i < missing.length; i += 50) {
    if (sessionId !== loadSessionId || myPriceSess !== priceSessionId) return;
    const chunk = missing.slice(i, i + 50);
    try {
      const res = await hubClient.fetchBatchPrices(chunk, cc);
      if (sessionId !== loadSessionId || myPriceSess !== priceSessionId) return;
      for (const [idStr, bp] of Object.entries(res.prices)) {
        priceMap[idStr] = bp;
        dirty = true;
        const gm = appState.games.find((x) => x.appid === Number(idStr));
        if (gm) applyPriceToGame(gm, bp);
      }
      emit({ type: "data_updated" });
    } catch {
      // continue next chunk
    }
  }

  if (dirty) void idbSet(cacheKey, priceMap, PRICE_TTL_MS);
}

export async function loadProfile(rawInput: string): Promise<void> {
  const inp = rawInput.trim();
  if (!inp) return;

  appState.error = "";
  appState.loading = true;
  const mySession = ++loadSessionId;
  appState.status = { text: "Загрузка профиля через Node.js API...", pct: 18 };
  emit({ type: "ui_changed" });

  try {
    const data = await hubClient.fetchProfile(inp);
    if (mySession !== loadSessionId) return;

    const symbols = generateChemicalSymbols(data.games.map((g) => g.name));
    appState.steamId = data.steamId;
    appState.nickname = data.nickname;
    appState.avatarUrl = data.avatarUrl;
    appState.timecreated = data.timecreated;
    appState.games = data.games.map((g, idx) => {
      const defGenre: GenreName = "Экшен и приключения";
      return {
        rank: idx + 1,
        appid: g.appid,
        name: g.name,
        shortName: g.name.replace(/[™®]/g, "").trim(),
        symbol: symbols[idx] ?? "Gm",
        mins: g.mins,
        mins2w: g.mins2w,
        hours: Math.round((g.mins / 60) * 100) / 100,
        lastPlayed: g.lastPlayed,
        prettyTime: formatPlaytime(g.mins),
        tier: assignTier(g.mins),
        genre: defGenre,
        color: GENRE_PALETTE[defGenre],
        tags: [],
        tagsObj: null,
        desc: "",
        price: null,
        priceInitial: null,
        priceFinal: null,
        batchPriceDone: false,
        priceStatus: "Нет данных",
        rating: null,
        dev: "",
        year: null,
        shots: [],
        reviews: [],
        avgMins: 0,
        medMins: 0,
        owners: "",
        metaDone: false,
      };
    });

    recomputeGenres();
    try {
      localStorage.setItem(LAST_ID_KEY, appState.steamId);
    } catch {
      // ignore
    }

    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("id", appState.steamId);
    window.history.replaceState({}, "", newUrl.toString());

    emit({ type: "profile_loaded" });

    void enrichPricesInBackground(mySession);
    void enrichMetadataViaBatch(mySession);
  } catch (err) {
    appState.error = err instanceof Error ? err.message : "Не удалось загрузить профиль.";
    appState.status = { text: "", pct: 0 };
    emit({ type: "ui_changed" });
  } finally {
    appState.loading = false;
    emit({ type: "ui_changed" });
  }
}

export function setRegion(regionId: RegionId): void {
  if (!(regionId in REGIONS) || regionId === appState.region) return;
  appState.region = regionId;
  try {
    localStorage.setItem(REGION_KEY, regionId);
  } catch {
    // ignore
  }

  if (appState.steamId && appState.games.length > 0) {
    for (const g of appState.games) {
      g.price = null;
      g.priceFinal = null;
      g.priceInitial = null;
      g.batchPriceDone = false;
    }
    emit({ type: "region_changed", region: getRegionConfig() });
    emit({ type: "data_updated" });
    void enrichPricesInBackground(loadSessionId);
  }
}

export function setTheme(theme: ThemeMode): void {
  appState.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
  emit({ type: "theme_changed", theme });
}

export function setActiveTab(tab: TabId): void {
  appState.activeTab = tab;
  emit({ type: "tab_changed", tab });
}
