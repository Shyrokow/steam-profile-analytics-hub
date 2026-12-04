import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default("*"),
  STEAM_API_KEY: z.string().default(""),
  STEAM_MAX_REQ_PER_MIN: z.coerce.number().int().min(1).max(120).default(20),
  STEAM_MAX_REQ_PER_DAY: z.coerce.number().int().min(10).max(90000).default(5000),
  STEAM_CONCURRENCY: z.coerce.number().int().min(1).max(5).default(2),
  STEAM_CIRCUIT_BREAKER_SEC: z.coerce.number().int().min(15).max(600).default(90),
  DATABASE_URL: z
    .string()
    .default("postgresql://steamhub:steamhub_dev_password@localhost:5432/steamhub?schema=public"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  return envSchema.parse(process.env);
}
