import "dotenv/config";
import { z } from "zod";

// a non-empty string, with the same message whether it's missing or blank
const required = (name: string) =>
  z.string({ error: `${name} is required` }).min(1, `${name} is required`);

// An empty value counts as unset: docker compose passes "" for `${VAR:-}` when VAR isn't set.
const optional = () => z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000), // 3000 is the Next.js frontend
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  // comma-separated list of allowed origins; empty = CORS disabled
  CORS_ORIGIN: z
    .string()
    .default("")
    .transform((s) =>
      s
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "DATABASE_URL must be a postgres URL",
  }),
  REDIS_URL: z.url().default("redis://localhost:6379"),
  JWT_SECRET: required("JWT_SECRET"),
  JWT_REFRESH_SECRET: required("JWT_REFRESH_SECRET"),

  // S3: floci in dev (S3_ENDPOINT set), real AWS in prod (S3_ENDPOINT unset).
  // The AWS SDK reads AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY from the environment itself,
  // and they're optional because an IAM role can supply credentials instead.
  S3_BUCKET: required("S3_BUCKET"),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_ENDPOINT: z.url().optional(),
  // Host the browser uses for presigned download links. Only differs from S3_ENDPOINT in Docker
  // dev (containers reach floci as http://floci:4566, the browser as http://localhost:4566).
  S3_PUBLIC_ENDPOINT: z.url().optional(),
  // AI (OpenAI for chat + embeddings). Only the worker calls OpenAI, so these are optional here
  // and the worker checks them at startup (assertAiConfigured in ai/models.ts).
  OPENAI_API_KEY: optional(),
  LLM_MODEL: optional(),
  EMBEDDING_MODEL: z.string().min(1).default("text-embedding-3-small"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console -- logger depends on env, so it can't be used here
  console.error("Invalid environment variables:\n" + z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
