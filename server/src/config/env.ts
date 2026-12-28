import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

dotenv.config({ path: resolve(serverRoot, ".env"), quiet: true });

const booleanString = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/studymate"),
  CLIENT_ORIGIN: z.string().min(1).default("http://localhost:5173,http://127.0.0.1:5173"),
  SEED_DEMO_DATA: booleanString.default(true),
  UPLOAD_DIR: z.string().min(1).default(resolve(serverRoot, ".data/uploads")),
  TRUST_PROXY: booleanString.default(false),
  COOKIE_SECURE: booleanString.optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", z.treeifyError(parsed.error));
  process.exit(1);
}

export const env = {
  ...parsed.data,
  UPLOAD_DIR: resolve(serverRoot, parsed.data.UPLOAD_DIR),
  isProduction: parsed.data.NODE_ENV === "production",
  cookieSecure: parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  clientOrigins: parsed.data.CLIENT_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean),
  clientBuildDir: resolve(serverRoot, "../client/dist"),
};
