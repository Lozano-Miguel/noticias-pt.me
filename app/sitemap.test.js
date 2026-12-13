import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";

const listEditions = vi.fn();
vi.mock("../lib/arquivoData.js", () => ({
  listEditions: (...args) => listEditions(...args),
  INDEX_EDITIONS_WITHOUT_NUMBERS: false,
}));

const { default: sitemap } = await import("./sitemap.js");

const urls = (entries) => entries.map((e) => e.url);

describe("sitemap", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    listEditions.mockResolvedValue([
      { date: "2026-03-09", number: 2, articleCount: 1200, headline: "x" },
      { date: "2026-03-08", number: 1, articleCount: null, headline: "y" },
    ]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("lists the arquivo and the editions that have numbers, not the Resumo-only ones", async () => {
    const list = urls(await sitemap());
    expect(list).toContain("https://noticias-pt.me/arquivo");
    expect(list).toContain("https://noticias-pt.me/arquivo/2026-03-09");
    expect(list).not.toContain("https://noticias-pt.me/arquivo/2026-03-08");
  });

  test("keeps the static pages and the arquivo when the database is down", async () => {
    listEditions.mockRejectedValue(new Error("db down"));
    expect(urls(await sitemap())).toEqual([
      "https://noticias-pt.me",
      "https://noticias-pt.me/newsletter",
      "https://noticias-pt.me/arquivo",
      "https://noticias-pt.me/sobre",
    ]);
  });
});
