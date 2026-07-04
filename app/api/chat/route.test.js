import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";

import { POST } from "./route.js";

function makeRequest(messages, ip = "9.9.9.9") {
  return new Request("https://example.com/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Real-IP": ip },
    body: JSON.stringify({ messages }),
  });
}

describe("POST /api/chat with a malformed Groq response", () => {
  let fetchSpy;
  let consoleErrorSpy;
  let originalGroqKey;

  beforeEach(() => {
    originalGroqKey = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = "test-key";
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    process.env.GROQ_API_KEY = originalGroqKey;
  });

  test("empty choices array returns a clean 500, not an unhandled TypeError", async () => {
    fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => ({
      ok: true,
      json: async () => ({ choices: [] }),
    }));

    const res = await POST(
      makeRequest([{ role: "user", content: "Olá" }], "9.9.9.1"),
    );

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ error: "internal_error" });

    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    const [, loggedError] = consoleErrorSpy.mock.calls[0];
    expect(loggedError).toBeInstanceOf(Error);
    expect(loggedError.message).toBe("Groq returned an empty response");
  });

  test("completely empty payload returns a clean 500, not an unhandled TypeError", async () => {
    fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => ({
      ok: true,
      json: async () => ({}),
    }));

    const res = await POST(
      makeRequest([{ role: "user", content: "Olá" }], "9.9.9.2"),
    );

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ error: "internal_error" });

    const [, loggedError] = consoleErrorSpy.mock.calls[0];
    expect(loggedError.message).toBe("Groq returned an empty response");
  });
});
