import { fetchSteamSpyTag } from "../clients/steamSpyClient.js";
import {
  fetchDevSearchHtml,
  fetchDevSearchJson,
  fetchMoreLikePageHtml,
} from "../clients/steamStoreClient.js";
import { prisma } from "../db/prisma.js";
import { parseOwnersMin } from "../lib/currency.js";
import { getCachedJson, setCachedJson } from "../lib/redisCache.js";
import { parseDevSearchHtml, parseDevSearchJson } from "../parsers/devSearchParser.js";
import { parseMoreLikeHtml } from "../parsers/moreLikeParser.js";

const RELATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function getMoreLikeService(appid: number) {
  const cutoff = new Date(Date.now() - RELATION_TTL_MS);
  const dbRows = await prisma.appRelation.findMany({
    where: { sourceAppid: appid, sourceType: "morelike", updatedAt: { gte: cutoff } },
    orderBy: { rank: "asc" },
  });

  if (dbRows.length > 0) {
    const items = dbRows.map((r) => ({ appid: r.targetAppid, name: r.targetName }));
    return { appid, count: items.length, items };
  }

  const html = await fetchMoreLikePageHtml(appid);
  const items = parseMoreLikeHtml(appid, html);

  if (items.length > 0) {
    await prisma.$transaction(
      items.map((it, idx) =>
        prisma.appRelation.upsert({
          where: {
            sourceAppid_targetAppid_sourceType: {
              sourceAppid: appid,
              targetAppid: it.appid,
              sourceType: "morelike",
            },
          },
          create: {
            sourceAppid: appid,
            targetAppid: it.appid,
            targetName: it.name,
            sourceType: "morelike",
            rank: idx + 1,
          },
          update: { targetName: it.name, rank: idx + 1 },
        }),
      ),
    );
  }

  return { appid, count: items.length, items };
}

export async function getTagGamesService(tag: string) {
  const cacheKey = `taggames:v1:${tag.toLowerCase()}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return cached;

  const js = await fetchSteamSpyTag(tag);
  if (!js || typeof js !== "object") return { tag, count: 0, items: [] };

  const parsed: Array<{
    appid: number; name: string; dev: string; pos: number; neg: number;
    rating: number; owners: string; ownersMin: number; avgMins: number;
    _pop: number; _gem: number;
  }> = [];

  for (const raw of Object.values(js)) {
    const id = Number(raw.appid ?? 0);
    const name = String(raw.name ?? "").trim();
    if (!id || !name) continue;
    const pos = Number(raw.positive ?? 0);
    const neg = Number(raw.negative ?? 0);
    const total = pos + neg;
    if (total < 40) continue;

    const rating = Math.round((pos / total) * 1000) / 10;
    const bayes = (pos + 25 * 0.72) / (total + 25);
    const owners = String(raw.owners ?? "").trim();
    const ownersMin = parseOwnersMin(owners);

    parsed.push({
      appid: id,
      name,
      dev: String(raw.developer ?? "").split(",")[0]?.trim() ?? "",
      pos,
      neg,
      rating,
      owners,
      ownersMin,
      avgMins: Number(raw.average_forever ?? 0),
      _pop: bayes * Math.log10(total + 10),
      _gem:
        ownersMin > 0 && ownersMin <= 500000 && total >= 60 && rating >= 83
          ? bayes * 100 + Math.log10(total + 1) * 4
          : 0,
    });
  }

  const topPop = [...parsed].sort((a, b) => b._pop - a._pop).slice(0, 120);
  const topGems = parsed.filter((x) => x._gem > 0).sort((a, b) => b._gem - a._gem).slice(0, 45);

  const seen = new Set<number>();
  const items = [...topPop, ...topGems]
    .filter((it) => {
      if (seen.has(it.appid)) return false;
      seen.add(it.appid);
      return true;
    })
    .map(({ _pop: _p, _gem: _g, ...rest }) => rest);

  const body = { tag, count: items.length, items };
  if (items.length > 0) await setCachedJson(cacheKey, body, 259200);
  return body;
}

export async function getDevGamesService(dev: string) {
  const cacheKey = `devgames:v1:${dev.toLowerCase()}`;
  const cached = await getCachedJson<unknown>(cacheKey);
  if (cached) return cached;

  const html = await fetchDevSearchHtml(dev);
  let items = parseDevSearchHtml(dev, html);

  if (items.length === 0) {
    const rawJson = await fetchDevSearchJson(dev);
    items = parseDevSearchJson(dev, rawJson);
  }

  const body = { dev, count: items.length, items };
  if (items.length > 0) await setCachedJson(cacheKey, body, 604800);
  return body;
}
