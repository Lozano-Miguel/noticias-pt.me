import { describe, test, expect, vi, beforeEach, afterEach, onTestFinished } from "vitest";

const getOrCreateSummary = vi.fn();
const getLatestSummary = vi.fn();
vi.mock("../summarize", () => ({
  getOrCreateSummary: (...args) => getOrCreateSummary(...args),
  getLatestSummary: (...args) => getLatestSummary(...args),
}));

const getSubscriberCount = vi.fn();
vi.mock("../subscribers", () => ({
  getSubscriberCount: (...args) => getSubscriberCount(...args),
}));

const { loadNewsletterPageData } = await import("../newsletterPage.js");

describe("loadNewsletterPageData", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getSubscriberCount.mockResolvedValue(27);
    getLatestSummary.mockResolvedValue({
      points: [{ text: "Governo aprova orçamento", url: "https://example.com/a" }],
      created_at: new Date(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("renders the real email for today's summary, with the real sender and subject", async () => {
    const data = await loadNewsletterPageData();

    expect(data.count).toBe(27);
    expect(data.previewHtml).toContain("Governo aprova orçamento");
    expect(data.previewHtml).not.toContain("sig=");
    expect(data.subject.startsWith("Resumo do Dia — ")).toBe(true);
    expect(data.from).toBe("Notícias PT <resumo@noticias-pt.me>");
  });

  test("never generates a summary, so page views can't trigger AI calls", async () => {
    await loadNewsletterPageData();

    expect(getOrCreateSummary).not.toHaveBeenCalled();
    expect(getLatestSummary).toHaveBeenCalledTimes(1);
  });

  test("skips the preview when no summary has been stored yet", async () => {
    getLatestSummary.mockResolvedValue(null);

    const data = await loadNewsletterPageData();

    expect(data.previewHtml).toBeNull();
    expect(data.count).toBe(27);
  });

  test("still returns the count when reading the summary fails", async () => {
    getLatestSummary.mockRejectedValue(new Error("connect ECONNREFUSED"));

    const data = await loadNewsletterPageData();

    expect(data.previewHtml).toBeNull();
    expect(data.count).toBe(27);
  });

  test("skips the preview when the summary has no points", async () => {
    getLatestSummary.mockResolvedValue({ points: [], created_at: new Date() });

    const data = await loadNewsletterPageData();

    expect(data.previewHtml).toBeNull();
  });

  test("still renders the preview when the count query fails", async () => {
    getSubscriberCount.mockRejectedValue(new Error("connect ECONNREFUSED"));

    const data = await loadNewsletterPageData();

    expect(data.count).toBeNull();
    expect(data.previewHtml).toContain("Governo aprova orçamento");
  });

  test("dates the preview by when the summary was made, in Lisbon time", async () => {
    // Run as the production container does (UTC). On a laptop already set to
    // Lisbon time this test would pass even without the timeZone fix.
    const originalTz = process.env.TZ;
    process.env.TZ = "UTC";
    onTestFinished(() => {
      if (originalTz === undefined) delete process.env.TZ;
      else process.env.TZ = originalTz;
    });

    // 23:30 UTC on 1 July is already 00:30 on 2 July in Lisbon (WEST, UTC+1).
    getLatestSummary.mockResolvedValue({
      points: [{ text: "Ponto", url: null }],
      created_at: new Date("2026-07-01T23:30:00Z"),
    });

    const data = await loadNewsletterPageData();

    expect(data.subject).toContain("2 de julho");
  });
});
