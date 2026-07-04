import { describe, test, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/fetchFeed.js", () => ({
  default: vi.fn(async () => ({ saved: 1, failed: 0 })),
}));

vi.mock("../../../lib/fetchEco.js", () => ({
  default: vi.fn(async () => {
    throw new Error("fetch failed: getaddrinfo ENOTFOUND invalid.invalid");
  }),
}));

vi.mock("../../../lib/db", () => ({
  default: vi.fn(async () => []),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const DAY_MS = 24 * 60 * 60 * 1000;
const oldDate = new Date(Date.now() - 10 * DAY_MS).toISOString();
const recentDate = new Date(Date.now() - 1 * DAY_MS).toISOString();

function makeRequest() {
  return new Request("https://example.com/api/fetch-feeds", {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
}

describe("GET /api/fetch-feeds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("lists ECO Sapo under failed (with a reason) when fetchAndSaveEco throws", async () => {
    const { GET } = await import("./route.js");

    const response = await GET(makeRequest());
    const json = await response.json();

    expect(json.succeeded).not.toContain("ECO Sapo");
    const ecoFailure = json.failed.find((entry) => entry.startsWith("ECO Sapo - "));
    expect(ecoFailure).toBeDefined();
    expect(ecoFailure).toContain("fetch failed");
  });

  test("cleanup deletes rows whose published_at OR (when null) created_at is older than 7 days, via a single delete path", async () => {
    const sql = (await import("../../../lib/db")).default;

    const articles = [
      { id: 1, published_at: null, created_at: oldDate }, // NULL published_at, old ingest -> deleted
      { id: 2, published_at: null, created_at: recentDate }, // NULL published_at, recent ingest -> kept
      { id: 3, published_at: oldDate, created_at: recentDate }, // old published_at -> deleted
      { id: 4, published_at: recentDate, created_at: oldDate }, // recent published_at -> kept
    ];

    let remaining = articles;
    const queries = [];

    sql.mockImplementation(async (strings, ...values) => {
      const text = strings.join("?");
      queries.push(text);
      if (text.includes("delete from articles")) {
        const [cleanupDate] = values;
        remaining = remaining.filter((article) => {
          const effective = article.published_at ?? article.created_at;
          return !(effective < cleanupDate);
        });
      }
      return [];
    });

    const { GET } = await import("./route.js");
    await GET(makeRequest());

    expect(remaining.map((a) => a.id)).toEqual([2, 4]);

    // Single cleanup path: no call to the cleanup_old_articles() DB function.
    expect(queries.some((q) => q.includes("cleanup_old_articles"))).toBe(false);
  });
});
