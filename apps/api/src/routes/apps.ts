import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  getAppMetaLegacyService,
  getAppReviewsService,
  getAppsBatchService,
  getBatchPricesService,
} from "../services/appMetaService.js";

const appMetaQuerySchema = z.object({
  appid: z.coerce.number().int().positive(),
  cc: z.string().trim().min(2).max(2).default("ua"),
});

const batchPricesQuerySchema = z.object({
  appids: z.string().default(""),
  cc: z.string().trim().min(2).max(2).default("ua"),
});

const reviewsQuerySchema = z.object({
  appid: z.coerce.number().int().positive(),
});

const batchAppsBodySchema = z.object({
  appids: z.array(z.number().int().positive()).min(1).max(60),
  cc: z.string().trim().min(2).max(2).default("ua"),
});

export async function registerAppsRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/appmeta", async (req, reply) => {
    const parsed = appMetaQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid appid" });
    }
    const cc = parsed.data.cc.toLowerCase();
    return getAppMetaLegacyService(parsed.data.appid, cc);
  });

  app.get("/api/batchprices", async (req, reply) => {
    const parsed = batchPricesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid query" });
    }
    const ids = parsed.data.appids
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    return getBatchPricesService(ids, parsed.data.cc.toLowerCase());
  });

  app.get("/api/reviews", async (req, reply) => {
    const parsed = reviewsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid appid" });
    }
    return getAppReviewsService(parsed.data.appid);
  });

  app.post("/api/apps/batch", async (req, reply) => {
    const parsed = batchAppsBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid batch body", details: parsed.error.flatten() });
    }
    return getAppsBatchService(parsed.data.appids, parsed.data.cc.toLowerCase());
  });
}
