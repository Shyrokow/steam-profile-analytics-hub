import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  getLeaderboard,
  getPlatformStatsSummary,
  type LeaderboardSort,
} from "../db/profileRepo.js";

const leaderboardQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["hours", "games", "value", "perfect"]).default("hours"),
});

export async function registerStatsRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/stats/leaderboard", async (request, reply) => {
    const parsed = leaderboardQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "Invalid query parameters",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { limit, sort } = parsed.data;
    const data = await getLeaderboard(limit, sort as LeaderboardSort);
    return reply.send(data);
  });

  app.get("/api/stats/summary", async (_request, reply) => {
    const summary = await getPlatformStatsSummary();
    return reply.send(summary);
  });
}
