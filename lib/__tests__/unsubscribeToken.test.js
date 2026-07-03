import { describe, test, expect, beforeAll } from "vitest";

beforeAll(() => {
  process.env.UNSUBSCRIBE_SECRET = "test-secret-value";
});

const { sign, verify } = await import("../unsubscribeToken.js");

describe("unsubscribeToken", () => {
  test("a signature produced by sign() verifies for the same email", () => {
    const email = "user@example.com";
    const sig = sign(email);
    expect(verify(email, sig)).toBe(true);
  });

  test("fails when the email is tampered with", () => {
    const sig = sign("user@example.com");
    expect(verify("attacker@example.com", sig)).toBe(false);
  });

  test("fails when the signature is tampered with", () => {
    const sig = sign("user@example.com");
    const tampered = sig.slice(0, -1) + (sig.at(-1) === "a" ? "b" : "a");
    expect(verify("user@example.com", tampered)).toBe(false);
  });

  test("fails for empty or missing email", () => {
    const sig = sign("user@example.com");
    expect(verify("", sig)).toBe(false);
    expect(verify(undefined, sig)).toBe(false);
  });

  test("fails for empty or missing signature", () => {
    expect(verify("user@example.com", "")).toBe(false);
    expect(verify("user@example.com", undefined)).toBe(false);
  });

  test("sign() throws for an empty email", () => {
    expect(() => sign("")).toThrow();
  });
});
