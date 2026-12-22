import "dotenv/config";

// Runs before any app module is imported, so env.ts, prisma and redis all pick these up.
// Tests get their own database (<name>_test) and Redis db 15: they never touch dev data.
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be set to run tests");

const db = new URL(process.env.DATABASE_URL);
if (!db.pathname.endsWith("_test")) db.pathname += "_test";
process.env.DATABASE_URL = db.toString();

const redis = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
redis.pathname = "/15";
process.env.REDIS_URL = redis.toString();

// S3 = floci (docker compose -f docker-compose.dev.yml up floci). Tests get their own bucket,
// like their own database, so they never touch dev uploads. global-setup creates it.
process.env.S3_BUCKET = "talentswipe-test";
process.env.S3_ENDPOINT ??= "http://localhost:4566";
delete process.env.S3_PUBLIC_ENDPOINT;
process.env.AWS_ACCESS_KEY_ID ??= "test"; // floci accepts any credentials
process.env.AWS_SECRET_ACCESS_KEY ??= "test";

// Never call OpenAI from tests (they use a fake model). A fake key means a forgotten mock fails
// with an auth error instead of spending real credit, even if .env holds a real key.
process.env.OPENAI_API_KEY = "sk-test-not-a-real-key";
process.env.LLM_MODEL = "fake-model";

process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = process.env.TEST_LOG_LEVEL ?? "silent";
