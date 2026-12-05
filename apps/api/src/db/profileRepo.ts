import { prisma } from "./prisma.js";

export interface ProfileSnapshotInput {
  steamId: string;
  nickname: string;
  avatarUrl: string;
  gamesCount: number;
  totalHours: number;
  accountValueUsd: number;
  perfectGames: number;
}

export async function upsertProfileSnapshot(input: ProfileSnapshotInput) {
  return prisma.profileSnapshot.upsert({
    where: { steamId: input.steamId },
    create: input,
    update: {
      nickname: input.nickname,
      avatarUrl: input.avatarUrl,
      gamesCount: input.gamesCount,
      totalHours: input.totalHours,
      accountValueUsd: input.accountValueUsd,
      perfectGames: input.perfectGames,
    },
  });
}

export async function getProfileSnapshot(steamId: string) {
  return prisma.profileSnapshot.findUnique({
    where: { steamId },
  });
}

export type LeaderboardSort = "hours" | "games" | "value" | "perfect";

export async function getLeaderboard(limit = 20, sortBy: LeaderboardSort = "hours") {
  const orderBy =
    sortBy === "games"
      ? { gamesCount: "desc" as const }
      : sortBy === "value"
        ? { accountValueUsd: "desc" as const }
        : sortBy === "perfect"
          ? { perfectGames: "desc" as const }
          : { totalHours: "desc" as const };

  const [totalProfiles, entries] = await Promise.all([
    prisma.profileSnapshot.count(),
    prisma.profileSnapshot.findMany({
      orderBy,
      take: limit,
    }),
  ]);
  return { totalProfiles, sortBy, entries };
}

export async function getPlatformStatsSummary() {
  const [totalProfiles, totalApps, totalMarketItems, aggregate] = await Promise.all([
    prisma.profileSnapshot.count(),
    prisma.app.count(),
    prisma.marketPrice.count(),
    prisma.profileSnapshot.aggregate({
      _avg: {
        gamesCount: true,
        totalHours: true,
        accountValueUsd: true,
        perfectGames: true,
      },
      _max: {
        gamesCount: true,
        totalHours: true,
        accountValueUsd: true,
        perfectGames: true,
      },
    }),
  ]);

  return {
    totalProfiles,
    totalApps,
    totalMarketItems,
    averages: {
      gamesCount: Math.round(aggregate._avg.gamesCount ?? 0),
      totalHours: Math.round(aggregate._avg.totalHours ?? 0),
      accountValueUsd: Math.round(aggregate._avg.accountValueUsd ?? 0),
      perfectGames: Math.round((aggregate._avg.perfectGames ?? 0) * 10) / 10,
    },
    records: {
      gamesCount: aggregate._max.gamesCount ?? 0,
      totalHours: Math.round(aggregate._max.totalHours ?? 0),
      accountValueUsd: Math.round(aggregate._max.accountValueUsd ?? 0),
      perfectGames: aggregate._max.perfectGames ?? 0,
    },
  };
}
