import cors from "@fastify/cors";
import Fastify from "fastify";
import { GENRE_PALETTE, REGION_IDS } from "@steam-hub/shared";
import { loadEnv } from "./config/env.js";
import { checkDbConnection, disconnectPrisma } from "./db/prisma.js";
import { startMarketPricesCron } from "./jobs/marketPricesCron.js";
import { getSteamQuotaUsage } from "./lib/circuitBreaker.js";
import { checkRedisConnection, disconnectRedis } from "./lib/redisCache.js";
import { registerAppsRoutes } from "./routes/apps.js";
import { registerInventoryRoutes } from "./routes/inventory.js";
import { registerProfileRoutes } from "./routes/profile.js";
import { registerRecommendRoutes } from "./routes/recommend.js";
import { registerStatsRoutes } from "./routes/stats.js";

const env = loadEnv();

export async function buildServer() {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
  });

  const stopCron =
    env.NODE_ENV !== "test"
      ? startMarketPricesCron({
          info: (msg) => app.log.info(msg),
          warn: (msg) => app.log.warn(msg),
        })
      : undefined;

  app.addHook("onClose", async () => {
    stopCron?.();
    await Promise.all([disconnectPrisma(), disconnectRedis()]);
  });

  app.get("/api/health", async () => {
    const [dbOk, redisOk, steamQuota] = await Promise.all([
      checkDbConnection(),
      checkRedisConnection(),
      getSteamQuotaUsage(),
    ]);
    return {
      status: dbOk && redisOk ? "ok" : "degraded",
      service: "@steam-hub/api",
      db: dbOk ? "connected" : "disconnected",
      redis: redisOk ? "connected" : "disconnected",
      regions: REGION_IDS,
      genresCount: Object.keys(GENRE_PALETTE).length,
      steamQuota,
      concurrency: env.STEAM_CONCURRENCY,
      timestamp: new Date().toISOString(),
    };
  });

  await registerProfileRoutes(app);
  await registerAppsRoutes(app);
  await registerInventoryRoutes(app);
  await registerRecommendRoutes(app);
  await registerStatsRoutes(app);

  return app;
}

const isDirectRun =
  process.argv[1]?.endsWith("server.ts") || process.argv[1]?.endsWith("server.js");

if (isDirectRun) {
  const app = await buildServer();
  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
