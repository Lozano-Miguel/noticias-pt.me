import { describe, test, expect, beforeAll } from "vitest";

beforeAll(() => {
  process.env.UNSUBSCRIBE_SECRET = "test-secret-value";
});

const { buildEmailHTML } = await import("./route.js");
const { verify } = await import("../../../../lib/unsubscribeToken.js");

describe("buildEmailHTML", () => {
  test("includes a signed unsubscribe link that verify() accepts", () => {
    const email = "reader@example.com";
    const html = buildEmailHTML(
      { points: [{ text: "Ponto um", url: null }] },
      { dateLabel: "3 de julho de 2026", unsubscribeEmail: email },
    );

    const match = html.match(/unsubscribe\?email=([^&"]+)&sig=([^"&]+)/);
    expect(match).not.toBeNull();

    const [, encodedEmail, sig] = match;
    expect(decodeURIComponent(encodedEmail)).toBe(email);
    expect(verify(email, sig)).toBe(true);
  });
});
