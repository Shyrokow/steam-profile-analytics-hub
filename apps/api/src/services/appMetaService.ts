import pLimit from "p-limit";
import { classifyGenre, type AppMeta, type PriceInfo } from "@steam-hub/shared";
import { fetchSteamSpyApp } from "../clients/steamSpyClient.js";
import { fetchStoreAppDetails, fetchStoreBatchPrices } from "../clients/steamStoreClient.js";
import { fetchAppReviewsV1 } from "../clients/steamWebClient.js";
import { loadEnv } from "../config/env.js";
import {
  getAppsByIds,
  getPricesByIds,
  upsertAppsBatch,
  upsertPricesBatch,
} from "../db/appRepo.js";
import { parseOwnersMin } from "../lib/currency.js";
import { getCachedJson, setCachedJson } from "../lib/redisCache.js";
import { cleanHtml, normalizeReview } from "../parsers/reviewCleaner.js";

const env = loadEnv();

async function fetchSingleAppMetaFromRemote(
  appid: number,
  cc: string,
): Promise<{ meta: AppMeta; price: PriceInfo | null; rateLimited: boolean }> {
  const [spy, storeRes] = await Promise.all([
    fetchSteamSpyApp(appid),
    fetchStoreAppDetails(appid, cc),
  ]);

  const tags: Record<string, number> =
    spy?.tags && typeof spy.tags === "object" && !Array.isArray(spy.tags) ? spy.tags : {};
  let storeGenres: string[] = spy?.genre
    ? String(spy.genre).split(",").map((x) => x.trim()).filter(Boolean)
    : [];

  const avgMins = Number(spy?.average_forever ?? 0);
  const medMins = Number(spy?.median_forever ?? 0);
  const owners = String(spy?.owners ?? "").trim() || null;
  const pos = Number(spy?.positive ?? 0);
  const neg = Number(spy?.negative ?? 0);

  let name = String(spy?.name ?? "").trim();
  let dev = String(spy?.developer ?? "").trim();
  let desc: string | null = null;
  let releaseYear: number | null = null;
  let shots: string[] = [];
  let price: PriceInfo | null = null;

  const d = storeRes.data;
  if (d) {
    if (d.name) name = cleanHtml(d.name);
    desc = cleanHtml(d.short_description) || null;
    if (storeGenres.length === 0 && Array.isArray(d.genres)) {
      storeGenres = d.genres.map((g) => g.description ?? "").filter(Boolean);
    }
    if (d.is_free) {
      price = { final: 0, initial: 0, discount: 0 };
    } else if (d.price_overview && typeof d.price_overview.final === "number") {
      price = {
        final: Math.round(d.price_overview.final) / 100,
        initial: Math.round(d.price_overview.initial ?? d.price_overview.final) / 100,
        discount: Number(d.price_overview.discount_percent ?? 0),
      };
    }
    const devs = d.developers?.length ? d.developers : (d.publishers ?? []);
    if (devs[0]) dev = devs[0].trim();
    const mYr = String(d.release_date?.date ?? "").match(/(19\d{2}|20\d{2})/);
    if (mYr?.[1]) releaseYear = Number(mYr[1]);
    shots = (d.screenshots ?? [])
      .slice(0, 4)
      .map((sc) => sc.path_thumbnail ?? sc.path_full ?? "")
      .filter(Boolean);
  }

  const totalRev = pos + neg;
  const rating = totalRev > 0 ? Math.round((pos / totalRev) * 1000) / 10 : null;
  const meta: AppMeta = {
    appid,
    name: name || `App ${appid}`,
    dev,
    releaseYear,
    genre: classifyGenre(tags, storeGenres),
    storeGenres,
    tags,
    rating,
    positive: pos,
    negative: neg,
    medMins,
    avgMins,
    owners,
    ownersMin: parseOwnersMin(owners),
    desc,
    shots,
    price,
  };

  return { meta, price, rateLimited: storeRes.rateLimited };
}

export async function getAppMetaLegacyService(appid: number, cc: string) {
  const [{ fresh: appFresh }, { fresh: priceFresh }] = await Promise.all([
    getAppsByIds([appid], 7),
    getPricesByIds([appid], cc, 24),
  ]);

  let meta = appFresh[appid];
  let price: PriceInfo | null = priceFresh[appid] ?? null;

  if (!meta) {
    const remote = await fetchSingleAppMetaFromRemote(appid, cc);
    meta = remote.meta;
    price = remote.price;
    if (!remote.rateLimited) {
      await upsertAppsBatch([meta]);
      if (price) await upsertPricesBatch(cc, { [appid]: price });
    }
  }

  const priceStatus =
    price === null ? "Нет данных" : price.final === 0 && price.initial === 0 ? "Бесплатно" : "Платная";

  return {
    appid: meta.appid,
    cc,
    name: meta.name,
    tags: meta.tags,
    storeGenres: meta.storeGenres,
    avgMins: meta.avgMins,
    medMins: meta.medMins,
    owners: meta.owners ?? "",
    ownersMin: meta.ownersMin,
    pos: meta.positive ?? 0,
    neg: meta.negative ?? 0,
    rating: meta.rating,
    desc: meta.desc ?? "",
    price: price ? price.final : null,
    priceInitial: price ? price.initial : null,
    discount: price ? price.discount : 0,
    priceStatus,
    dev: meta.dev,
    year: meta.releaseYear,
    shots: meta.shots,
  };
}

export async function getBatchPricesService(appids: number[], cc: string) {
  const ids = Array.from(new Set(appids.filter((n) => n > 0))).slice(0, 60);
  if (ids.length === 0) return { cc, prices: {} as Record<string, PriceInfo> };

  const { fresh, missingIds } = await getPricesByIds(ids, cc, 24);
  const merged: Record<number, PriceInfo> = { ...fresh };
  let detectedCurrency = "";
  let rateLimited = false;

  if (missingIds.length > 0) {
    const res = await fetchStoreBatchPrices(missingIds, cc);
    rateLimited = res.rateLimited;
    if (res.entries) {
      const toSave: Record<number, PriceInfo> = {};
      for (const id of missingIds) {
        const entry = res.entries[String(id)];
        const po = entry?.success && entry.data && !Array.isArray(entry.data) ? entry.data.price_overview : undefined;
        if (po) {
          if (!detectedCurrency && po.currency) detectedCurrency = String(po.currency);
          const fin = Number(po.final ?? 0);
          const init = Number(po.initial ?? fin);
          toSave[id] = {
            final: Math.round(fin) / 100,
            initial: Math.round(init) / 100,
            discount: Number(po.discount_percent ?? 0),
          };
        } else {
          toSave[id] = { final: 0, initial: 0, discount: 0 };
        }
        merged[id] = toSave[id]!;
      }
      await upsertPricesBatch(cc, toSave);
    }
  }

  return { cc, currency: detectedCurrency, prices: merged, ...(rateLimited ? { rateLimited: true } : {}) };
}

export async function getAppsBatchService(appids: number[], cc: string) {
  const ids = Array.from(new Set(appids.filter((n) => n > 0))).slice(0, 60);
  const [{ fresh: apps, missingIds }, { fresh: prices }] = await Promise.all([
    getAppsByIds(ids, 7),
    getPricesByIds(ids, cc, 24),
  ]);

  let rateLimited = false;
  if (missingIds.length > 0) {
    const limit = pLimit(env.STEAM_CONCURRENCY);
    const fetchedApps: AppMeta[] = [];
    const fetchedPrices: Record<number, PriceInfo> = {};

    await Promise.all(
      missingIds.map((id) =>
        limit(async () => {
          const res = await fetchSingleAppMetaFromRemote(id, cc);
          if (res.rateLimited) {
            rateLimited = true;
            return;
          }
          apps[id] = res.meta;
          fetchedApps.push(res.meta);
          if (res.price) {
            prices[id] = res.price;
            fetchedPrices[id] = res.price;
          }
        }),
      ),
    );

    if (fetchedApps.length > 0) await upsertAppsBatch(fetchedApps);
    if (Object.keys(fetchedPrices).length > 0) await upsertPricesBatch(cc, fetchedPrices);
  }

  return { cc, apps, prices, ...(rateLimited ? { rateLimited: true } : {}) };
}

export async function getAppReviewsService(appid: number) {
  const cacheKey = `reviews:v1:${appid}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return cached;

  const passes: Array<[string[], number, number]> = [
    [["russian"], 0, 365],
    [["russian"], 1, 0],
    [["english"], 0, 365],
  ];

  const reviews: Array<{ text: string; up: boolean; hrs: number }> = [];
  let ratingPct: number | null = null;

  for (const [langs, flt, dr] of passes) {
    if (reviews.length >= 4) break;
    const resp = await fetchAppReviewsV1(appid, langs, flt, dr);
    if (!resp) continue;

    if (ratingPct === null) {
      const tp = resp.total_positive ?? resp.query_summary?.total_positive;
      const tr = resp.total_reviews ?? resp.query_summary?.total_reviews;
      if (tp != null && tr && tr > 0) ratingPct = Math.round((tp / tr) * 1000) / 10;
    }

    for (const rv of resp.reviews ?? []) {
      const txt = normalizeReview(rv.review);
      if (!txt) continue;
      if (reviews.some((x) => x.text.slice(0, 28).toLowerCase() === txt.slice(0, 28).toLowerCase())) {
        continue;
      }
      const minsAuth = rv.author?.playtime_at_review ?? rv.author?.playtime_forever ?? 0;
      reviews.push({
        text: txt,
        up: Boolean(rv.voted_up),
        hrs: minsAuth ? Math.round((minsAuth / 60) * 10) / 10 : 0,
      });
      if (reviews.length >= 4) break;
    }
  }

  const body = { appid, ratingPct, reviews };
  await setCachedJson(cacheKey, body, 259200);
  return body;
}
