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

export async function getLeaderboard(limit = 20) {
  const [totalProfiles, topByHours] = await Promise.all([
    prisma.profileSnapshot.count(),
    prisma.profileSnapshot.findMany({
      orderBy: { totalHours: "desc" },
      take: limit,
    }),
  ]);
  return { totalProfiles, topByHours };
}
