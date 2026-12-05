import { describe, expect, it } from "vitest";
import { compareProfiles, GENRE_PALETTE, type ComparableProfile } from "@steam-hub/shared";

function makeProfile(
  steamId: string,
  nickname: string,
  games: Array<{ appid: number; name: string; mins: number; mins2w?: number; genre?: keyof typeof GENRE_PALETTE }>,
  timecreated = 1577836800, // 2020-01-01
): ComparableProfile {
  return {
    steamId,
    nickname,
    avatarUrl: "",
    timecreated,
    games: games.map((g) => {
      const genre = g.genre ?? "Экшен и приключения";
      return {
        appid: g.appid,
        name: g.name,
        mins: g.mins,
        mins2w: g.mins2w ?? 0,
        lastPlayed: 0,
        genre,
        color: GENRE_PALETTE[genre],
      };
    }),
  };
}

describe("compareProfiles", () => {
  const fixedNow = Date.UTC(2026, 0, 1);

  it("returns 100% compatibility for identical profiles", () => {
    const a = makeProfile("76561198000000001", "Alice", [
      { appid: 570, name: "Dota 2", mins: 6000, mins2w: 120, genre: "MOBA" },
      { appid: 730, name: "CS2", mins: 3000, genre: "Сетевые и такт. шутеры" },
    ]);
    const b = makeProfile("76561198000000002", "AliceClone", [
      { appid: 570, name: "Dota 2", mins: 6000, mins2w: 120, genre: "MOBA" },
      { appid: 730, name: "CS2", mins: 3000, genre: "Сетевые и такт. шутеры" },
    ]);

    const res = compareProfiles(a, b, { nowMs: fixedNow, hasGenreData: true });
    expect(res.compatibility.overall).toBe(100);
    expect(res.compatibility.libraryOverlapPct).toBe(100);
    expect(res.compatibility.playtimeSimilarityPct).toBe(100);
    expect(res.compatibility.genreSimilarityPct).toBe(100);
    expect(res.compatibility.verdict).toBe("Игровые близнецы");
    expect(res.sharedCount).toBe(2);
    expect(res.onlyACount).toBe(0);
    expect(res.onlyBCount).toBe(0);
    expect(res.summaryA.accountAgeYears).toBe(6);
  });

  it("partitions shared, onlyA, onlyB games and computes KPIs accurately", () => {
    const a = makeProfile("76561198000000001", "PlayerA", [
      { appid: 570, name: "Dota 2", mins: 12000, mins2w: 300, genre: "MOBA" },
      { appid: 1086940, name: "Baldur's Gate 3", mins: 6000, genre: "CRPG / Классические RPG" },
      { appid: 1245620, name: "Elden Ring", mins: 0, genre: "Souls-like" },
    ]);
    const b = makeProfile("76561198000000002", "PlayerB", [
      { appid: 570, name: "Dota 2", mins: 6000, genre: "MOBA" },
      { appid: 730, name: "CS2", mins: 9000, mins2w: 180, genre: "Сетевые и такт. шутеры" },
    ]);

    const res = compareProfiles(a, b, { nowMs: fixedNow, hasGenreData: true });

    expect(res.sharedCount).toBe(1);
    expect(res.sharedBothPlayedCount).toBe(1);
    expect(res.onlyACount).toBe(2);
    expect(res.onlyBCount).toBe(1);
    expect(res.unionCount).toBe(4);

    expect(res.summaryA.totalGames).toBe(3);
    expect(res.summaryA.playedGames).toBe(2);
    expect(res.summaryA.unplayedGames).toBe(1);
    expect(res.summaryA.totalHours).toBe(300);
    expect(res.summaryA.recentHours2w).toBe(5);
    expect(res.summaryA.topGame).toEqual({ appid: 570, name: "Dota 2", hours: 200 });

    expect(res.summaryB.totalHours).toBe(250);
    expect(res.summaryB.backlogPct).toBe(0);

    const dota = res.games.find((g) => g.appid === 570);
    expect(dota?.status).toBe("shared");
    expect(dota?.leader).toBe("a");
    expect(dota?.diffHours).toBe(100);
    expect(res.topSharedFavorites[0]?.appid).toBe(570);
  });

  it("handles completely disjoint or empty libraries gracefully", () => {
    const a = makeProfile("76561198000000001", "EmptyA", []);
    const b = makeProfile("76561198000000002", "SoloB", [
      { appid: 400, name: "Portal", mins: 180, genre: "Головоломки, пати и софт" },
    ]);

    const res = compareProfiles(a, b, { nowMs: fixedNow, hasGenreData: true });
    expect(res.compatibility.overall).toBe(0);
    expect(res.compatibility.verdict).toBe("Два разных мира");
    expect(res.sharedCount).toBe(0);
    expect(res.onlyBCount).toBe(1);
    expect(res.summaryA.topGame).toBeNull();
  });
});
