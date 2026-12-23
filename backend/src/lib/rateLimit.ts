import redis from "../config/redis.js";

// Fixed-window counter: true while `key` has been hit at most `limit` times in the current
// `windowSeconds` window. The first hit starts the window (EXPIRE ... NX).
// ponytail: fixed window allows a burst of 2×limit across a window edge; a sliding window
// (sorted set) if that ever matters.
export async function withinRateLimit(key: string, limit: number, windowSeconds: number) {
  const results = await redis.multi().incr(key).expire(key, windowSeconds, "NX").exec();
  const count = Number(results?.[0]?.[1] ?? 0);
  return count <= limit;
}
