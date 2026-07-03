import { describe, test, expect } from "vitest";
import {
  getClientIp,
  isRateLimited,
  sweepExpiredBuckets,
  _buckets,
} from "../ratelimit.js";

function makeRequest(headers) {
  return { headers: new Map(Object.entries(headers)) };
}

describe("getClientIp", () => {
  test("returns the x-real-ip header value", () => {
    const request = makeRequest({ "x-real-ip": "203.0.113.7" });
    expect(getClientIp(request)).toBe("203.0.113.7");
  });

  test("ignores a spoofed x-forwarded-for header", () => {
    const request = makeRequest({
      "x-forwarded-for": "1.2.3.4, 203.0.113.7",
      "x-real-ip": "203.0.113.7",
    });
    expect(getClientIp(request)).not.toBe("1.2.3.4");
    expect(getClientIp(request)).toBe("203.0.113.7");
  });

  test("returns null when x-real-ip is absent, even if x-forwarded-for is present", () => {
    const request = makeRequest({ "x-forwarded-for": "1.2.3.4" });
    expect(getClientIp(request)).toBeNull();
  });
});

describe("isRateLimited", () => {
  test("blocks the request when the client IP is missing, instead of pooling into a shared bucket", () => {
    const request = makeRequest({});
    const result = isRateLimited(request, { limit: 5, windowMs: 60_000 });
    expect(result).toBe(true);
  });
});

describe("sweepExpiredBuckets", () => {
  test("removes buckets whose resetAt has already passed", () => {
    _buckets.clear();
    const now = Date.now();
    _buckets.set("expired-1", { count: 1, resetAt: now - 1000 });
    _buckets.set("expired-2", { count: 1, resetAt: now - 500 });
    _buckets.set("still-active", { count: 1, resetAt: now + 60_000 });

    sweepExpiredBuckets();

    expect(_buckets.size).toBe(1);
    expect(_buckets.has("still-active")).toBe(true);
  });
});
