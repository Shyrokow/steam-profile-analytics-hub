import type { GenreName } from "../constants/genres.js";

export type RegionId = "ua" | "us" | "eu" | "pl" | "kz";
export type CurrencyCode = "UAH" | "USD" | "EUR" | "PLN" | "KZT";
export type TierRank = "S" | "A" | "B" | "C" | "D" | "E" | "F";

export interface RegionConfig {
  readonly id: RegionId;
  readonly cc: string;
  readonly currency: CurrencyCode;
  readonly symbol: string;
  readonly prefix: boolean;
  readonly rateFallback: number;
  readonly label: string;
}

export interface SteamProfile {
  steamId: string;
  name: string;
  avatar: string;
  profileUrl: string;
  timeCreated: number | null;
  countryCode: string | null;
}

export interface GameItem {
  appid: number;
  name: string;
  mins: number;
  hours: number;
  lastPlayed: number;
  tier: TierRank;
  symbol: string;
  genre: GenreName;
  dev?: string;
  releaseYear?: number | null;
  tags?: Record<string, number>;
  rating?: number | null;
  medMins?: number;
  avgMins?: number;
  owners?: string | null;
  ownersMin?: number;
  desc?: string | null;
  shots?: string[];
  priceFinal?: number | null;
  priceInitial?: number | null;
  discountPct?: number;
}

export interface GenreStat {
  genre: GenreName;
  color: string;
  gamesCount: number;
  playedCount: number;
  backlogCount: number;
  totalHours: number;
  sharePct: number;
}

export interface BadgeItem {
  badgeId: number;
  level: number;
  completionTime: number;
  xp: number;
  appid?: number;
}

export interface AchievementEntry {
  t: number;
  n: string;
}

export interface AchievementsSummary {
  appid: number;
  total: number;
  unlocked: number;
  items?: AchievementEntry[];
}
