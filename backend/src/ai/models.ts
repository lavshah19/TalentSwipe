import { ChatOpenAI } from "@langchain/openai";
import { env } from "../config/env";

// The only file that knows the AI provider. Everything else asks for "a chat model".

// Called by worker.ts at startup, so a missing key is a clear boot error, not a failed job.
export function assertAiConfigured() {
  const missing = (["OPENAI_API_KEY", "LLM_MODEL"] as const).filter((name) => !env[name]);
  if (missing.length) {
    throw new Error(`The worker needs ${missing.join(" and ")} (see .env.example)`);
  }
}

export function getChatModel() {
  assertAiConfigured();
  return new ChatOpenAI({
    model: env.LLM_MODEL,
    apiKey: env.OPENAI_API_KEY,
    // BullMQ already retries the whole job with backoff; retrying inside too would multiply calls.
    maxRetries: 0,
    timeout: 90_000,
  });
}
