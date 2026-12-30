/**
 * Sliding-window in-memory rate limiter for single-node demo deployments.
 * Production note: replace backing Map with Redis / Upstash distributed limiter
 * when scaling across multiple server instances.
 */

interface Bucket {
  timestamps: number[];
}

const g = globalThis as unknown as {
  __eldercareRateBuckets?: Map<string, Bucket>;
};

function getStore(): Map<string, Bucket> {
  if (!g.__eldercareRateBuckets) {
    g.__eldercareRateBuckets = new Map<string, Bucket>();
  }
  return g.__eldercareRateBuckets;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  // Periodic opportunistic pruning to avoid unbounded memory growth
  if (store.size > 2000) {
    for (const [k, b] of store.entries()) {
      const kept = b.timestamps.filter((t) => t > cutoff);
      if (kept.length === 0) store.delete(k);
      else b.timestamps = kept;
    }
  }

  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function getClientRateKey(req: Request, prefix: string, extra?: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0]?.trim() : "local";
  return `${prefix}:${ip}${extra ? `:${extra}` : ""}`;
}
