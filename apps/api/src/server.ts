import cors from "@fastify/cors";
import Fastify from "fastify";
import { GENRE_PALETTE, REGION_IDS } from "@steam-hub/shared";
import { loadEnv } from "./config/env.js";

const env = loadEnv();

export async function buildServer() {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
  });

  app.get("/api/health", async () => {
    return {
      status: "ok",
      service: "@steam-hub/api",
      regions: REGION_IDS,
      genresCount: Object.keys(GENRE_PALETTE).length,
      timestamp: new Date().toISOString(),
    };
  });

  return app;
}

const isDirectRun = process.argv[1]?.endsWith("server.ts") || process.argv[1]?.endsWith("server.js");

if (isDirectRun) {
  const app = await buildServer();
  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
