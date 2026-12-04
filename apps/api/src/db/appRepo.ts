import type { Prisma } from "@prisma/client";
import type { AppMeta, GenreName, PriceInfo } from "@steam-hub/shared";
import { GENRE_PALETTE } from "@steam-hub/shared";
import { prisma } from "./prisma.js";

export interface AppsLookupResult {
  fresh: Record<number, AppMeta>;
  missingIds: number[];
}

export interface PricesLookupResult {
  fresh: Record<number, PriceInfo>;
  missingIds: number[];
}

function toGenreName(value: string): GenreName {
  if (value in GENRE_PALETTE) {
    return value as GenreName;
  }
  return "Экшен и приключения";
}

function toStringArray(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function toTagsRecord(value: Prisma.JsonValue): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "number") result[k] = v;
  }
  return result;
}

export async function getAppsByIds(
  appids: readonly number[],
  maxAgeDays = 7,
): Promise<AppsLookupResult> {
  const uniqueIds = Array.from(new Set(appids));
  if (uniqueIds.length === 0) return { fresh: {}, missingIds: [] };

  const cutoff = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);
  const rows = await prisma.app.findMany({
    where: {
      appid: { in: uniqueIds },
      updatedAt: { gte: cutoff },
    },
  });

  const fresh: Record<number, AppMeta> = {};
  for (const row of rows) {
    fresh[row.appid] = {
      appid: row.appid,
      name: row.name,
      dev: row.dev,
      releaseYear: row.releaseYear,
      genre: toGenreName(row.genre),
      storeGenres: toStringArray(row.storeGenres),
      tags: toTagsRecord(row.tags),
      rating: row.rating,
      positive: row.positive,
      negative: row.negative,
      medMins: row.medMins,
      avgMins: row.avgMins,
      owners: row.owners,
      ownersMin: row.ownersMin,
      desc: row.desc,
      shots: toStringArray(row.shots),
    };
  }

  const missingIds = uniqueIds.filter((id) => !(id in fresh));
  return { fresh, missingIds };
}

export async function upsertAppsBatch(apps: readonly AppMeta[]): Promise<void> {
  if (apps.length === 0) return;

  await prisma.$transaction(
    apps.map((app) =>
      prisma.app.upsert({
        where: { appid: app.appid },
        create: {
          appid: app.appid,
          name: app.name,
          dev: app.dev,
          releaseYear: app.releaseYear,
          genre: app.genre,
          storeGenres: app.storeGenres,
          tags: app.tags,
          rating: app.rating,
          positive: app.positive ?? 0,
          negative: app.negative ?? 0,
          medMins: app.medMins,
          avgMins: app.avgMins,
          owners: app.owners,
          ownersMin: app.ownersMin,
          desc: app.desc,
          shots: app.shots,
        },
        update: {
          name: app.name,
          dev: app.dev,
          releaseYear: app.releaseYear,
          genre: app.genre,
          storeGenres: app.storeGenres,
          tags: app.tags,
          rating: app.rating,
          positive: app.positive ?? 0,
          negative: app.negative ?? 0,
          medMins: app.medMins,
          avgMins: app.avgMins,
          owners: app.owners,
          ownersMin: app.ownersMin,
          desc: app.desc,
          shots: app.shots,
        },
      }),
    ),
  );
}

export async function getPricesByIds(
  appids: readonly number[],
  regionCc: string,
  maxAgeHours = 24,
): Promise<PricesLookupResult> {
  const uniqueIds = Array.from(new Set(appids));
  if (uniqueIds.length === 0) return { fresh: {}, missingIds: [] };

  const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
  const rows = await prisma.appPrice.findMany({
    where: {
      appid: { in: uniqueIds },
      regionCc,
      updatedAt: { gte: cutoff },
    },
  });

  const fresh: Record<number, PriceInfo> = {};
  for (const row of rows) {
    fresh[row.appid] = {
      final: row.priceFinal,
      initial: row.priceInitial,
      discount: row.discountPct,
    };
  }

  const missingIds = uniqueIds.filter((id) => !(id in fresh));
  return { fresh, missingIds };
}

export async function upsertPricesBatch(
  regionCc: string,
  prices: Record<number, PriceInfo>,
): Promise<void> {
  const entries = Object.entries(prices).map(([id, info]) => ({
    appid: Number(id),
    info,
  }));
  if (entries.length === 0) return;

  const existingApps = await prisma.app.findMany({
    where: { appid: { in: entries.map((e) => e.appid) } },
    select: { appid: true },
  });
  const existingSet = new Set(existingApps.map((a) => a.appid));
  const validEntries = entries.filter((e) => existingSet.has(e.appid));
  if (validEntries.length === 0) return;

  await prisma.$transaction(
    validEntries.flatMap(({ appid, info }) => {
      const ops: Prisma.PrismaPromise<unknown>[] = [
        prisma.appPrice.upsert({
          where: { appid_regionCc: { appid, regionCc } },
          create: {
            appid,
            regionCc,
            priceInitial: info.initial,
            priceFinal: info.final,
            discountPct: info.discount,
          },
          update: {
            priceInitial: info.initial,
            priceFinal: info.final,
            discountPct: info.discount,
          },
        }),
      ];

      if (info.discount > 0) {
        ops.push(
          prisma.priceHistory.create({
            data: {
              appid,
              regionCc,
              priceFinal: info.final,
              discountPct: info.discount,
            },
          }),
        );
      }
      return ops;
    }),
  );
}
