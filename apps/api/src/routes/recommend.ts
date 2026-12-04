import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  getDevGamesService,
  getMoreLikeService,
  getTagGamesService,
} from "../services/recommendService.js";

const moreLikeQuerySchema = z.object({
  appid: z.coerce.number().int().positive(),
});

const tagQuerySchema = z.object({
  tag: z.string().trim().min(1),
});

const devQuerySchema = z.object({
  dev: z.string().trim().min(1),
});

export async function registerRecommendRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/morelike", async (req, reply) => {
    const parsed = moreLikeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid appid" });
    }
    return getMoreLikeService(parsed.data.appid);
  });

  app.get("/api/taggames", async (req, reply) => {
    const parsed = tagQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid tag" });
    }
    return getTagGamesService(parsed.data.tag);
  });

  app.get("/api/devgames", async (req, reply) => {
    const parsed = devQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid dev" });
    }
    return getDevGamesService(parsed.data.dev);
  });
}
