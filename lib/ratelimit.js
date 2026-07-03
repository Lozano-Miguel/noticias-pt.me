const buckets = new Map();
export const _buckets = buckets;

export function sweepExpiredBuckets() {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
}

const sweepInterval = setInterval(sweepExpiredBuckets, 10 * 60 * 1000);
sweepInterval.unref?.();

export function getClientIp(request) {
  const realIp = request.headers.get("x-real-ip");
  return realIp ? realIp.trim() : null;
}

export function isRateLimited(request, { limit, windowMs }) {
  const ip = getClientIp(request);
  if (!ip) return true;

  const key = `${ip}:${limit}:${windowMs}`;
  const now = Date.now();

  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  if (bucket.count >= limit) return true;

  bucket.count += 1;
  return false;
}
