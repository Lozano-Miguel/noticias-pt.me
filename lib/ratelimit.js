const buckets = new Map();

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
