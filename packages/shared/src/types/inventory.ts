import type { CurrencyCode } from "./profile.js";

export type InventoryAppId = 730 | 570 | 440 | 252490 | 753;

export interface InventoryItem {
  appid: InventoryAppId;
  marketHashName: string;
  name: string;
  type: string;
  iconUrl: string;
  rarityColor: string | null;
  tradable: boolean;
  marketable: boolean;
  count: number;
  priceUnit?: number | null;
  priceEstimated?: boolean;
}

export interface InventoryPageResponse {
  appid: InventoryAppId;
  items: InventoryItem[];
  totalCount: number;
  moreItems: boolean;
  lastAssetId: string | null;
  private?: boolean;
  rateLimited?: boolean;
}

export interface MarketPriceMap {
  appid: InventoryAppId;
  currency: CurrencyCode;
  rate: number;
  prices: Record<string, number>;
  updatedAt: string;
}
