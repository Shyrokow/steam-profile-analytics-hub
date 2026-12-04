export type RecSourceType = "morelike" | "tag" | "dev";

export interface MoreLikeItem {
  appid: number;
  name: string;
  rank: number;
}

export interface TagGameItem {
  appid: number;
  name: string;
  positive: number;
  negative: number;
  ownersMin: number;
  rating: number;
}

export interface DevGameItem {
  appid: number;
  name: string;
}

export interface RecCandidate {
  appid: number;
  name: string;
  score: number;
  sources: RecSourceType[];
  anchorMatches: number[];
  tagMatches: string[];
  devMatch?: string;
  rating: number | null;
  positive: number;
  negative: number;
  ownersMin: number;
  inWishlist: boolean;
  priceFinal?: number | null;
  priceInitial?: number | null;
  discountPct?: number;
}
