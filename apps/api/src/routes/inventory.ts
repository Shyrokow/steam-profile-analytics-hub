import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  getInventoryService,
  getItemPriceService,
  getMarketPricesService,
} from "../services/inventoryService.js";

const inventoryQuerySchema = z.object({
  steamid: z.string().trim().min(1),
  appid: z.coerce.number().int().positive(),
  contextid: z.string().trim().optional(),
  start_assetid: z.string().trim().optional(),
});

const pricesQuerySchema = z.object({
  appid: z.coerce.number().int().positive(),
  currency: z.string().trim().optional(),
});

const itemPriceQuerySchema = z.object({
  appid: z.coerce.number().int().positive(),
  name: z.string().trim().min(1),
  currency: z.string().trim().optional(),
});

export async function registerInventoryRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/inventory", async (req, reply) => {
    const parsed = inventoryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid steamid or appid" });
    }
    const { steamid, appid } = parsed.data;
    const contextid = parsed.data.contextid || (appid === 753 ? "6" : "2");
    const startAssetId = parsed.data.start_assetid ?? "";
    return getInventoryService(steamid, appid, contextid, startAssetId);
  });

  app.get("/api/prices", async (req, reply) => {
    const parsed = pricesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid appid" });
    }
    return getMarketPricesService(parsed.data.appid, parsed.data.currency);
  });

  app.get("/api/itemprice", async (req, reply) => {
    const parsed = itemPriceQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid appid or name" });
    }
    return getItemPriceService(parsed.data.appid, parsed.data.name, parsed.data.currency);
  });
}
