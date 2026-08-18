import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(8000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DB_HOST: z.string().default("127.0.0.1"),
  DB_PORT: z.coerce.number().default(3306),
  DB_USER: z.string().default("giveblood"),
  DB_PASSWORD: z.string().default("giveblood"),
  DB_NAME: z.string().default("giveblood"),
  JWT_SECRET: z.string().min(8),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  SMS_PROVIDER: z.enum(["console", "twilio"]).default("console"),
  DEV_OTP: z.string().optional(),
});

export const env = envSchema.parse(process.env);
