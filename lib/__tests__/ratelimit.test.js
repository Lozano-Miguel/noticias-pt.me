import { describe, test, expect } from "vitest";
import { getClientIp, isRateLimited } from "../ratelimit.js";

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
