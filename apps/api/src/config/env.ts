import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default("*"),
  STEAM_API_KEY: z.string().default(""),
  DATABASE_URL: z
    .string()
    .default("postgresql://steamhub:steamhub_dev_password@localhost:5432/steamhub?schema=public"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  return envSchema.parse(process.env);
}
