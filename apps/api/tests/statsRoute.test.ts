import Fastify from "fastify";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/db/profileRepo.js", () => ({
  getLeaderboard: vi.fn(async (limit: number, sortBy: string) => ({
    totalProfiles: 2,
    sortBy,
    entries: [
      {
        steamId: "76561198000000001",
        nickname: "Commander",
        avatarUrl: "https://example.com/a.jpg",
        gamesCount: 320,
        totalHours: 4820.5,
        accountValueUsd: 1950,
        perfectGames: 14,
      },
    ].slice(0, limit),
  })),
  getPlatformStatsSummary: vi.fn(async () => ({
    totalProfiles: 2,
    totalApps: 1450,
    totalMarketItems: 18500,
    averages: { gamesCount: 210, totalHours: 3100, accountValueUsd: 1200, perfectGames: 8.5 },
    records: { gamesCount: 320, totalHours: 4820, accountValueUsd: 1950, perfectGames: 14 },
  })),
}));

import { registerStatsRoutes } from "../src/routes/stats.js";

describe("stats routes", () => {
  it("returns leaderboard with validated sort and limit", async () => {
    const app = Fastify();
    await registerStatsRoutes(app);

    const res = await app.inject({
      method: "GET",
      url: "/api/stats/leaderboard?sort=games&limit=5",
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.sortBy).toBe("games");
    expect(body.totalProfiles).toBe(2);
    expect(body.entries).toHaveLength(1);
    await app.close();
  });

  it("rejects invalid leaderboard sort parameter with 400", async () => {
    const app = Fastify();
    await registerStatsRoutes(app);

    const res = await app.inject({
      method: "GET",
      url: "/api/stats/leaderboard?sort=invalid&limit=500",
    });

    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it("returns platform summary from database", async () => {
    const app = Fastify();
    await registerStatsRoutes(app);

    const res = await app.inject({
      method: "GET",
      url: "/api/stats/summary",
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.totalApps).toBe(1450);
    expect(body.records.perfectGames).toBe(14);
    await app.close();
  });
});
