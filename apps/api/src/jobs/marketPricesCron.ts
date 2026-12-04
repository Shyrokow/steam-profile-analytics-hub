import cron from "node-cron";
import { fetchMarketPricesUsd } from "../clients/marketClient.js";
import { prisma } from "../db/prisma.js";
import { getUsdRates } from "../lib/currency.js";

const TRACKED_MARKET_APPIDS = [730, 570, 440, 252490] as const;
const CHUNK_SIZE = 500;

export interface CronLogger {
  info: (msg: string) => void;
  warn: (msg: string) => void;
}

export async function syncMarketPricesOnce(logger?: CronLogger): Promise<Record<number, number>> {
  const counts: Record<number, number> = {};

  for (const appid of TRACKED_MARKET_APPIDS) {
    const rawItems = await fetchMarketPricesUsd(appid);
    if (!rawItems || rawItems.length === 0) {
      counts[appid] = 0;
      logger?.warn(`[marketPricesCron] Skipped appid=${appid} (no data)`);
      continue;
    }

    const valid = rawItems
      .map((it) => ({
        marketHashName: String(it.market_hash_name ?? "").trim(),
        priceUsd: Number(it.price ?? 0),
      }))
      .filter((x) => x.marketHashName.length > 0 && Number.isFinite(x.priceUsd) && x.priceUsd > 0);

    for (let i = 0; i < valid.length; i += CHUNK_SIZE) {
      const slice = valid.slice(i, i + CHUNK_SIZE);
      await prisma.$transaction(
        slice.map((item) =>
          prisma.marketPrice.upsert({
            where: {
              appid_marketHashName: {
                appid,
                marketHashName: item.marketHashName,
              },
            },
            create: {
              appid,
              marketHashName: item.marketHashName,
              priceUsd: item.priceUsd,
            },
            update: {
              priceUsd: item.priceUsd,
            },
          }),
        ),
      );
    }

    counts[appid] = valid.length;
    logger?.info(`[marketPricesCron] Synced ${valid.length} prices for appid=${appid}`);
  }

  await getUsdRates();
  logger?.info("[marketPricesCron] Refreshed USD currency rates in Redis");
  return counts;
}

export function startMarketPricesCron(logger?: CronLogger): () => void {
  const task = cron.schedule("0 */6 * * *", () => {
    void syncMarketPricesOnce(logger).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      logger?.warn(`[marketPricesCron] Failed: ${msg}`);
    });
  });

  return () => {
    void task.stop();
  };
}
