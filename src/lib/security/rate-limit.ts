type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, RateLimitBucket>();

function getBucketKey(scope: string, identifier: string): string {
  return `${scope}:${identifier}`;
}

export function applyRateLimit(opts: {
  scope: string;
  identifier: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const key = getBucketKey(opts.scope, opts.identifier);
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + opts.windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, opts.limit - 1), resetAt };
  }

  existing.count += 1;
  buckets.set(key, existing);

  const remaining = Math.max(0, opts.limit - existing.count);
  return {
    allowed: existing.count <= opts.limit,
    remaining,
    resetAt: existing.resetAt,
  };
}
