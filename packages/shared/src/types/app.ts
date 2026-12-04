import type { GenreName } from "../constants/genres.js";

export interface PriceInfo {
  final: number;
  initial: number;
  discount: number;
}

export interface AppMeta {
  appid: number;
  name: string;
  dev: string;
  releaseYear: number | null;
  genre: GenreName;
  storeGenres: string[];
  tags: Record<string, number>;
  rating: number | null;
  positive?: number;
  negative?: number;
  medMins: number;
  avgMins: number;
  owners: string | null;
  ownersMin: number;
  desc: string | null;
  shots: string[];
  price?: PriceInfo | null;
}

export interface BatchAppsRequest {
  appids: number[];
  cc: string;
}

export interface BatchAppsResponse {
  cc: string;
  apps: Record<number, AppMeta>;
  prices: Record<number, PriceInfo>;
  rateLimited?: boolean;
}
