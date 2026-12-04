import cors from "@fastify/cors";
import Fastify from "fastify";
import { GENRE_PALETTE, REGION_IDS } from "@steam-hub/shared";
import { loadEnv } from "./config/env.js";
import { checkDbConnection, disconnectPrisma } from "./db/prisma.js";

const env = loadEnv();

export async function buildServer() {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
  });

  app.addHook("onClose", async () => {
    await disconnectPrisma();
  });

  app.get("/api/health", async () => {
    const dbOk = await checkDbConnection();
    return {
      status: dbOk ? "ok" : "degraded",
      service: "@steam-hub/api",
      db: dbOk ? "connected" : "disconnected",
      regions: REGION_IDS,
      genresCount: Object.keys(GENRE_PALETTE).length,
      steamLimits: {
        maxPerMin: env.STEAM_MAX_REQ_PER_MIN,
        maxPerDay: env.STEAM_MAX_REQ_PER_DAY,
        concurrency: env.STEAM_CONCURRENCY,
      },
      timestamp: new Date().toISOString(),
    };
  });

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
