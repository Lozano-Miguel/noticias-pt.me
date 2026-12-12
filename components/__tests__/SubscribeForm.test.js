import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import {
  submitSubscription,
  setNewsletterCooldown,
  isNewsletterCooldownActive,
} from "../SubscribeForm";

function fakeFetch({ ok = true, json = async () => ({ success: true }) } = {}) {
  return vi.fn(async () => ({ ok, json }));
}

describe("submitSubscription", () => {
  test("returns success when the API accepts the email", async () => {
    const result = await submitSubscription("reader@example.com", fakeFetch());
    expect(result).toBe("success");
  });

  test("returns error when the API responds with a non-OK status", async () => {
    const result = await submitSubscription("reader@example.com", fakeFetch({ ok: false }));
    expect(result).toBe("error");
  });

  test("returns error when the response body isn't JSON", async () => {
    const json = async () => {
      throw new SyntaxError("Unexpected token <");
    };
    const result = await submitSubscription("reader@example.com", fakeFetch({ json }));
    expect(result).toBe("error");
  });

  test("returns error instead of throwing when the network fails", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(submitSubscription("reader@example.com", fetchImpl)).resolves.toBe("error");
  });

  test("POSTs the email as JSON to the subscribe endpoint", async () => {
    const fetchImpl = fakeFetch();
    await submitSubscription("reader@example.com", fetchImpl);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/newsletter/subscribe");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ email: "reader@example.com" });
  });
});

describe("newsletter pop-up cooldown", () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test("is inactive until someone subscribes or dismisses", () => {
    expect(isNewsletterCooldownActive()).toBe(false);
  });

  test("subscribing anywhere silences the pop-up for 24 hours", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
    setNewsletterCooldown();

    // Same key the pop-up has always used, so existing visitors keep their cooldown.
    expect(localStorage.getItem("newsletter_cooldown")).not.toBeNull();
    expect(isNewsletterCooldownActive()).toBe(true);

    vi.setSystemTime(new Date("2026-12-13T10:00:01Z"));
    expect(isNewsletterCooldownActive()).toBe(false);
  });

  test("treats blocked storage as no cooldown instead of throwing", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    });
    expect(() => setNewsletterCooldown()).not.toThrow();
    expect(isNewsletterCooldownActive()).toBe(false);
  });
});
