import { GENRE_PALETTE, type GenreName } from "./constants/genres.js";

export interface ComparableGame {
  appid: number;
  name: string;
  mins: number;
  mins2w: number;
  lastPlayed: number;
  genre: GenreName;
  color: string;
}

export interface ComparableProfile {
  steamId: string;
  nickname: string;
  avatarUrl: string;
  timecreated: number;
  games: ComparableGame[];
}

export interface ProfileCompareSummary {
  steamId: string;
  nickname: string;
  avatarUrl: string;
  timecreated: number;
  accountAgeYears: number | null;
  totalGames: number;
  playedGames: number;
  unplayedGames: number;
  backlogPct: number;
  totalHours: number;
  recentHours2w: number;
  avgHoursPerPlayed: number;
  topGame: { appid: number; name: string; hours: number } | null;
}

export type CompareGameStatus = "shared" | "onlyA" | "onlyB";
export type CompareLeader = "a" | "b" | "tie";

export interface ComparedGameRow {
  appid: number;
  name: string;
  genre: GenreName;
  color: string;
  status: CompareGameStatus;
  minsA: number;
  minsB: number;
  hoursA: number;
  hoursB: number;
  totalHours: number;
  diffHours: number;
  leader: CompareLeader;
}

export interface GenreCompareRow {
  genre: GenreName;
  color: string;
  hoursA: number;
  pctA: number;
  gamesA: number;
  hoursB: number;
  pctB: number;
  gamesB: number;
  combinedHours: number;
}

export interface CompatibilityBreakdown {
  overall: number;
  libraryOverlapPct: number;
  playtimeSimilarityPct: number;
  genreSimilarityPct: number;
  verdict: string;
}

export interface ProfileComparisonResult {
  summaryA: ProfileCompareSummary;
  summaryB: ProfileCompareSummary;
  compatibility: CompatibilityBreakdown;
  sharedCount: number;
  sharedBothPlayedCount: number;
  onlyACount: number;
  onlyBCount: number;
  unionCount: number;
  games: ComparedGameRow[];
  topSharedFavorites: ComparedGameRow[];
  genres: GenreCompareRow[];
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function computeSummary(profile: ComparableProfile, nowMs: number): ProfileCompareSummary {
  const totalGames = profile.games.length;
  let playedGames = 0;
  let totalMins = 0;
  let recentMins2w = 0;
  let topGame: ComparableGame | null = null;

  for (const g of profile.games) {
    if (g.mins > 0) playedGames += 1;
    totalMins += g.mins;
    recentMins2w += g.mins2w;
    if (!topGame || g.mins > topGame.mins) {
      topGame = g;
    }
  }

  const unplayedGames = totalGames - playedGames;
  const totalHours = round1(totalMins / 60);
  const recentHours2w = round1(recentMins2w / 60);
  const backlogPct = totalGames > 0 ? round1((unplayedGames / totalGames) * 100) : 0;
  const avgHoursPerPlayed = playedGames > 0 ? round1(totalMins / 60 / playedGames) : 0;

  let accountAgeYears: number | null = null;
  if (profile.timecreated > 0) {
    const diffYears = (nowMs / 1000 - profile.timecreated) / (365.25 * 24 * 3600);
    if (diffYears >= 0) accountAgeYears = round1(diffYears);
  }

  return {
    steamId: profile.steamId,
    nickname: profile.nickname,
    avatarUrl: profile.avatarUrl,
    timecreated: profile.timecreated,
    accountAgeYears,
    totalGames,
    playedGames,
    unplayedGames,
    backlogPct,
    totalHours,
    recentHours2w,
    avgHoursPerPlayed,
    topGame: topGame && topGame.mins > 0
      ? { appid: topGame.appid, name: topGame.name, hours: round1(topGame.mins / 60) }
      : null,
  };
}

function cosineSimilarity(pairs: ReadonlyArray<readonly [number, number]>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [a, b] of pairs) {
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function getCompatibilityVerdict(score: number): string {
  if (score >= 80) return "Игровые близнецы";
  if (score >= 60) return "Отличная совместимость";
  if (score >= 40) return "Есть общий язык";
  if (score >= 20) return "Разные орбиты";
  return "Два разных мира";
}

export function compareProfiles(
  profileA: ComparableProfile,
  profileB: ComparableProfile,
  options?: { nowMs?: number; hasGenreData?: boolean },
): ProfileComparisonResult {
  const nowMs = options?.nowMs ?? Date.now();
  const summaryA = computeSummary(profileA, nowMs);
  const summaryB = computeSummary(profileB, nowMs);

  const mapA = new Map<number, ComparableGame>();
  const mapB = new Map<number, ComparableGame>();
  for (const g of profileA.games) mapA.set(g.appid, g);
  for (const g of profileB.games) mapB.set(g.appid, g);

  const allAppIds = new Set<number>([...mapA.keys(), ...mapB.keys()]);
  const rows: ComparedGameRow[] = [];

  let sharedCount = 0;
  let sharedBothPlayedCount = 0;
  let onlyACount = 0;
  let onlyBCount = 0;

  const playtimeVec: Array<readonly [number, number]> = [];

  for (const appid of allAppIds) {
    const gA = mapA.get(appid);
    const gB = mapB.get(appid);
    const minsA = gA?.mins ?? 0;
    const minsB = gB?.mins ?? 0;
    const hoursA = round1(minsA / 60);
    const hoursB = round1(minsB / 60);
    const totalHours = round1((minsA + minsB) / 60);
    const diffHours = round1((minsA - minsB) / 60);

    let status: CompareGameStatus;
    if (gA && gB) {
      status = "shared";
      sharedCount += 1;
      if (minsA > 0 && minsB > 0) sharedBothPlayedCount += 1;
    } else if (gA) {
      status = "onlyA";
      onlyACount += 1;
    } else {
      status = "onlyB";
      onlyBCount += 1;
    }

    const leader: CompareLeader =
      minsA === minsB ? "tie" : minsA > minsB ? "a" : "b";

    const ref = gA ?? gB;
    const genre: GenreName = ref?.genre ?? "Экшен и приключения";
    const color = ref?.color ?? GENRE_PALETTE[genre];

    rows.push({
      appid,
      name: ref?.name ?? `App ${appid}`,
      genre,
      color,
      status,
      minsA,
      minsB,
      hoursA,
      hoursB,
      totalHours,
      diffHours,
      leader,
    });

    if (minsA > 0 || minsB > 0) {
      playtimeVec.push([Math.log1p(minsA / 60), Math.log1p(minsB / 60)]);
    }
  }

  rows.sort((x, y) => y.totalHours - x.totalHours || x.name.localeCompare(y.name, "ru"));

  const topSharedFavorites = rows
    .filter((r) => r.status === "shared")
    .sort((x, y) => {
      const minX = Math.min(x.minsA, x.minsB);
      const minY = Math.min(y.minsA, y.minsB);
      if (minY !== minX) return minY - minX;
      return y.totalHours - x.totalHours;
    })
    .slice(0, 6);

  // Genre distribution comparison
  const genreAgg = new Map<
    GenreName,
    { minsA: number; minsB: number; gamesA: number; gamesB: number }
  >();
  let totalMinsA = 0;
  let totalMinsB = 0;

  for (const g of profileA.games) {
    totalMinsA += g.mins;
    const entry = genreAgg.get(g.genre) ?? { minsA: 0, minsB: 0, gamesA: 0, gamesB: 0 };
    entry.minsA += g.mins;
    entry.gamesA += 1;
    genreAgg.set(g.genre, entry);
  }
  for (const g of profileB.games) {
    totalMinsB += g.mins;
    const entry = genreAgg.get(g.genre) ?? { minsA: 0, minsB: 0, gamesA: 0, gamesB: 0 };
    entry.minsB += g.mins;
    entry.gamesB += 1;
    genreAgg.set(g.genre, entry);
  }

  const genreVec: Array<readonly [number, number]> = [];
  const genres: GenreCompareRow[] = [];

  for (const [genre, agg] of genreAgg.entries()) {
    const hoursA = round1(agg.minsA / 60);
    const hoursB = round1(agg.minsB / 60);
    const pctA = totalMinsA > 0 ? round1((agg.minsA / totalMinsA) * 100) : 0;
    const pctB = totalMinsB > 0 ? round1((agg.minsB / totalMinsB) * 100) : 0;
    genres.push({
      genre,
      color: GENRE_PALETTE[genre],
      hoursA,
      pctA,
      gamesA: agg.gamesA,
      hoursB,
      pctB,
      gamesB: agg.gamesB,
      combinedHours: round1((agg.minsA + agg.minsB) / 60),
    });
    genreVec.push([pctA, pctB]);
  }
  genres.sort((x, y) => y.combinedHours - x.combinedHours);

  // Compatibility index
  const unionCount = allAppIds.size;
  const minLib = Math.min(mapA.size, mapB.size);
  const jaccard = unionCount > 0 ? sharedCount / unionCount : 0;
  const overlapCoeff = minLib > 0 ? sharedCount / minLib : 0;
  const libraryOverlapPct = Math.round(((0.5 * jaccard + 0.5 * overlapCoeff) * 100));
  const playtimeSimilarityPct = Math.round(cosineSimilarity(playtimeVec) * 100);
  const genreSimilarityPct = Math.round(cosineSimilarity(genreVec) * 100);

  const hasGenreData = options?.hasGenreData ?? genres.length > 1;
  const overall = hasGenreData
    ? Math.round(0.35 * libraryOverlapPct + 0.35 * playtimeSimilarityPct + 0.3 * genreSimilarityPct)
    : Math.round(0.5 * libraryOverlapPct + 0.5 * playtimeSimilarityPct);

  return {
    summaryA,
    summaryB,
    compatibility: {
      overall: Math.max(0, Math.min(100, overall)),
      libraryOverlapPct,
      playtimeSimilarityPct,
      genreSimilarityPct,
      verdict: getCompatibilityVerdict(overall),
    },
    sharedCount,
    sharedBothPlayedCount,
    onlyACount,
    onlyBCount,
    unionCount,
    games: rows,
    topSharedFavorites,
    genres,
  };
}
