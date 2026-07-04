import { describe, test, expect, vi, beforeEach } from "vitest";

// Mock the rss-parser module
vi.mock("rss-parser", () => {
  return {
    default: class MockParser {
      constructor(options) {
        this.options = options;
      }

      async parseURL(url) {
        return {
          items: [
            {
              title: "Article 1",
              content: "Content 1",
              link: "https://example.com/1",
              pubDate: "2024-01-01T10:00:00Z",
            },
            {
              title: "Article 2",
              content: "Content 2",
              link: "https://example.com/2",
              pubDate: "2024-01-02T10:00:00Z",
            },
            {
              title: "Article 3",
              content: "Content 3",
              link: "https://example.com/3",
              pubDate: "2024-01-03T10:00:00Z",
            },
          ],
        };
      }
    },
  };
});

// Mock the db module
let mockSqlCallCount = 0;
vi.mock("../db.js", () => {
  return {
    default: vi.fn(async (strings, ...values) => {
      mockSqlCallCount++;
      // Throw on the second item's upsert
      if (mockSqlCallCount === 2) {
        throw new Error("Constraint violation on item 2");
      }
    }),
  };
});

describe("fetchAndSave", () => {
  beforeEach(() => {
    vi.resetModules();
    mockSqlCallCount = 0;
    vi.clearAllMocks();
  });

  test("handles per-item errors and continues processing, returning saved and failed counts", async () => {
    // We need to import after mocking
    const fetchAndSave = (await import("../fetchFeed.js")).default;
    const sql = (await import("../db.js")).default;

    const source = {
      name: "Test Source",
      url: "https://example.com/feed",
      category: "Test",
      is_paywall: false,
    };

    const result = await fetchAndSave(source);

    // Should have 2 successful upserts (items 1 and 3) and 1 failed (item 2)
    expect(result).toEqual({ saved: 2, failed: 1 });

    // Verify sql was called 3 times (once per item)
    expect(sql).toHaveBeenCalledTimes(3);
  });
});

describe("parsePubDate (RTP Notícias DST-aware correction)", () => {
  test("subtracts 0 hours in winter, when Lisbon is UTC+0 (WET, no DST)", async () => {
    const { parsePubDate } = await import("../fetchFeed.js");

    // Raw RTP pubDate carries an explicit +0000 offset, so Date.parse
    // already resolves it to 2026-01-15T10:00:00.000Z. In winter Lisbon has
    // no DST offset, so the correction should be 0 hours.
    const result = parsePubDate(
      "Thu, 15 Jan 2026 10:00:00 +0000",
      "RTP Notícias",
    );

    expect(result).toBe("2026-01-15T10:00:00.000Z");
  });

  test("subtracts 1 hour in summer, when Lisbon is UTC+1 (WEST, DST)", async () => {
    const { parsePubDate } = await import("../fetchFeed.js");

    // Raw RTP pubDate carries an explicit +0100 offset, so Date.parse
    // already resolves it to 2026-07-15T09:00:00.000Z. In summer Lisbon
    // observes DST (UTC+1), so the correction should be 1 hour.
    const result = parsePubDate(
      "Wed, 15 Jul 2026 10:00:00 +0100",
      "RTP Notícias",
    );

    expect(result).toBe("2026-07-15T08:00:00.000Z");
  });

  test("does not adjust timestamps for other sources", async () => {
    const { parsePubDate } = await import("../fetchFeed.js");

    const result = parsePubDate("Wed, 15 Jul 2026 10:00:00 +0100", "Other Source");

    expect(result).toBe("2026-07-15T09:00:00.000Z");
  });
});
