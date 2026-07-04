import { describe, test, expect, beforeAll, beforeEach, vi } from "vitest";

beforeAll(() => {
  process.env.UNSUBSCRIBE_SECRET = "test-secret-value";
  process.env.CRON_SECRET = "test-cron-secret";
  process.env.RESEND_API_KEY = "test-resend-key";
});

const getOrCreateSummary = vi.fn();
vi.mock("../../../../lib/summarize", () => ({
  getOrCreateSummary: (...args) => getOrCreateSummary(...args),
}));

const sqlMock = vi.fn();
vi.mock("../../../../lib/db", () => ({
  default: (...args) => sqlMock(...args),
}));

const batchSend = vi.fn(async () => ({ error: null }));
vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(function Resend() {
    return { batch: { send: (...args) => batchSend(...args) } };
  }),
}));

const { buildEmailHTML, GET } = await import("./route.js");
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

function makeRequest() {
  return new Request("https://example.com/api/newsletter/send", {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
}

describe("GET /api/newsletter/send", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOrCreateSummary.mockResolvedValue({
      points: [{ text: "Ponto principal", url: "https://example.com/a" }],
    });
    sqlMock.mockResolvedValue([{ email: "reader@example.com" }]);
    batchSend.mockResolvedValue({ error: null });
  });

  test("gets the summary directly from getOrCreateSummary, without any HTTP fetch to /api/summarize", async () => {
    const fetchSpy = vi.spyOn(global, "fetch");

    const response = await GET(makeRequest());
    const json = await response.json();

    expect(json.success).toBe(true);
    expect(getOrCreateSummary).toHaveBeenCalledTimes(1);
    expect(getOrCreateSummary).toHaveBeenCalledWith();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  test("email HTML sent to subscribers contains the day's points", async () => {
    await GET(makeRequest());

    expect(batchSend).toHaveBeenCalledTimes(1);
    const [chunk] = batchSend.mock.calls[0];
    expect(chunk).toHaveLength(1);
    expect(chunk[0].html).toContain("Ponto principal");
    expect(chunk[0].html).toContain("https://example.com/a");
  });

  test("rejects requests without a valid CRON_SECRET bearer token", async () => {
    const response = await GET(new Request("https://example.com/api/newsletter/send"));
    expect(response.status).toBe(401);
    expect(getOrCreateSummary).not.toHaveBeenCalled();
  });
});
