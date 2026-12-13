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

vi.mock("../../../lib/editions.js", () => ({
  syncEditions: vi.fn(async () => ({ created: 1, computed: 1 })),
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

  test("records editions after ingestion and reports the counts", async () => {
    const { syncEditions } = await import("../../../lib/editions.js");
    const fetchAndSaveEco = (await import("../../../lib/fetchEco.js")).default;
    const { GET } = await import("./route.js");

    const response = await GET(makeRequest());
    const json = await response.json();

    expect(syncEditions).toHaveBeenCalledTimes(1);
    expect(syncEditions).toHaveBeenCalledWith({ computeNumbers: true });
    expect(syncEditions.mock.invocationCallOrder[0]).toBeGreaterThan(fetchAndSaveEco.mock.invocationCallOrder[0]);
    expect(json.editions).toEqual({ created: 1, computed: 1 });
  });

  test("when every source fails (vault offline), numbers wait for a run that fetched something", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchAndSave = (await import("../../../lib/fetchFeed.js")).default;
    fetchAndSave.mockRejectedValue(new Error("getaddrinfo EAI_AGAIN"));
    const { syncEditions } = await import("../../../lib/editions.js");
    const { GET } = await import("./route.js");

    const json = await (await GET(makeRequest())).json();

    expect(json.succeeded).toEqual([]);
    expect(syncEditions).toHaveBeenCalledWith({ computeNumbers: false });
    fetchAndSave.mockResolvedValue({ saved: 1, failed: 0 });
  });

  test("when only a few sources answer (flaky network), numbers still wait", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchAndSave = (await import("../../../lib/fetchFeed.js")).default;
    fetchAndSave.mockImplementation(async (source) => {
      if (source.name !== "Público") throw new Error("timeout");
      return { saved: 1, failed: 0 };
    });
    const { syncEditions } = await import("../../../lib/editions.js");
    const { GET } = await import("./route.js");

    try {
      const json = await (await GET(makeRequest())).json();

      expect(json.succeeded).toEqual(["Público"]);
      expect(syncEditions).toHaveBeenCalledWith({ computeNumbers: false });
    } finally {
      fetchAndSave.mockImplementation(async () => ({ saved: 1, failed: 0 }));
    }
  });

  test("counts outlets, not feeds: two big outlets answering alone don't make a quorum", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchAndSave = (await import("../../../lib/fetchFeed.js")).default;
    // Notícias ao Minuto (10 feeds) and RTP (6 feeds) answer; every other outlet times out.
    fetchAndSave.mockImplementation(async (source) => {
      if (source.name !== "Notícias ao Minuto" && source.name !== "RTP Notícias") throw new Error("timeout");
      return { saved: 1, failed: 0 };
    });
    const { syncEditions } = await import("../../../lib/editions.js");
    const { GET } = await import("./route.js");

    try {
      const json = await (await GET(makeRequest())).json();

      expect(json.succeeded.length).toBeGreaterThanOrEqual(json.failed.length); // more feeds answered…
      expect(syncEditions).toHaveBeenCalledWith({ computeNumbers: false }); // …but only 2 of 11 outlets
    } finally {
      fetchAndSave.mockImplementation(async () => ({ saved: 1, failed: 0 }));
    }
  });

  test("one outlet failing every run (Renascença's 8 feeds) doesn't block the numbers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchAndSave = (await import("../../../lib/fetchFeed.js")).default;
    fetchAndSave.mockImplementation(async (source) => {
      if (source.name === "Renascença") throw new Error("Status code 403");
      return { saved: 1, failed: 0 };
    });
    const { syncEditions } = await import("../../../lib/editions.js");
    const { GET } = await import("./route.js");

    try {
      const json = await (await GET(makeRequest())).json();

      expect(json.failed.filter((f) => f.startsWith("Renascença"))).toHaveLength(8);
      expect(syncEditions).toHaveBeenCalledWith({ computeNumbers: true });
    } finally {
      fetchAndSave.mockImplementation(async () => ({ saved: 1, failed: 0 }));
    }
  });

  test("a failing editions step never changes the ingestion result", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { syncEditions } = await import("../../../lib/editions.js");
    const { GET } = await import("./route.js");
    const baseline = await (await GET(makeRequest())).json();
    syncEditions.mockRejectedValueOnce(new Error("editions exploded"));

    const response = await GET(makeRequest());
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.succeeded).toEqual(baseline.succeeded);
    expect(json.failed).toEqual(baseline.failed);
    expect(json.editions).toEqual({ error: "editions exploded" });
  });
});
