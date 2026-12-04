import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  getAchievementsService,
  getBadgesService,
  getProfileService,
  getWishlistService,
} from "../services/profileService.js";

const profileQuerySchema = z.object({
  input: z.string().optional(),
  steamid: z.string().optional(),
});

const achievementsQuerySchema = z.object({
  steamid: z.string().trim().min(1),
  appid: z.coerce.number().int().positive(),
});

const steamIdQuerySchema = z.object({
  steamid: z.string().trim().min(1),
});

export async function registerProfileRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/profile", async (req, reply) => {
    const parsed = profileQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid query parameters" });
    }
    const rawInput = parsed.data.input ?? parsed.data.steamid ?? "";
    const result = await getProfileService(rawInput);
    return reply.status(result.status).send(result.body);
  });

  app.get("/api/achievements", async (req, reply) => {
    const parsed = achievementsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid steamid or appid" });
    }
    const result = await getAchievementsService(parsed.data.steamid, parsed.data.appid);
    return reply.status(result.status).send(result.body);
  });

  app.get("/api/badges", async (req, reply) => {
    const parsed = steamIdQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid steamid" });
    }
    const result = await getBadgesService(parsed.data.steamid);
    return reply.status(result.status).send(result.body);
  });

  app.get("/api/wishlist", async (req, reply) => {
    const parsed = steamIdQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid steamid" });
    }
    const result = await getWishlistService(parsed.data.steamid);
    return reply.status(result.status).send(result.body);
  });
}
