import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import sql from "../db.js";
import { getOrCreateSummary } from "../summarize.js";

// Integration test against the real local Postgres (see .env.local /
// docker-compose db), exercising the actual pg_advisory_xact_lock path.
// Only the outbound Groq HTTP call is mocked, so this test genuinely
// exercises Postgres locking/transaction semantics, not a fake.
describe("getOrCreateSummary concurrency", () => {
  let groqCallCount = 0;
  let fetchSpy;

  beforeEach(async () => {
    groqCallCount = 0;

    // Clean slate: no summary within the last 3h, and one recent article so
    // the prompt-building/matching code has something to work with.
    await sql`delete from summaries where created_at >= now() - interval '3 hours'`;
    await sql`delete from articles where url = 'https://example.com/race-test-article'`;
    await sql`
      insert into articles (title, source, url, published_at)
      values ('Artigo de teste de concorrência', 'Test Source', 'https://example.com/race-test-article', now())
    `;

    fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => {
      groqCallCount++;
      // Small delay so concurrent callers genuinely overlap while this call
      // is in flight, widening the race window instead of resolving
      // synchronously.
      await new Promise((resolve) => setTimeout(resolve, 50));
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: "1. Primeiro ponto de teste.\n2. Segundo ponto.",
              },
            },
          ],
        }),
      };
    });
  });

  afterEach(async () => {
    fetchSpy.mockRestore();
    await sql`delete from summaries where created_at >= now() - interval '3 hours'`;
    await sql`delete from articles where url = 'https://example.com/race-test-article'`;
  });

  test("5 concurrent calls with an empty cache produce exactly 1 Groq call and 1 summaries row", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => getOrCreateSummary()),
    );

    expect(groqCallCount).toBe(1);

    const rows = await sql`
      select * from summaries where created_at >= now() - interval '3 hours'
    `;
    expect(rows.length).toBe(1);

    // Every caller should have received the same (single) generated summary,
    // not a mix of independently generated duplicates.
    for (const result of results) {
      expect(result.content).toBe(rows[0].content);
    }
  }, 20000);
});
