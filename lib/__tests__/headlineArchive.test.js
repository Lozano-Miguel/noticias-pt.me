import { describe, test, expect, beforeEach, afterEach } from "vitest";
import sql from "../db.js";
import { moveOldArticlesToArchive } from "../headlineArchive.js";

// Integration test against the throwaway Postgres (see CLAUDE.md).
const PREFIX = "https://example.com/archive-test/";
const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();
const cutoff = new Date(now - 7 * DAY_MS).toISOString();
const old = new Date(now - 10 * DAY_MS).toISOString();
const recent = new Date(now - 1 * DAY_MS).toISOString();

async function cleanup() {
  await sql`delete from articles where url like ${PREFIX + "%"}`;
  await sql`delete from headline_archive where url like ${PREFIX + "%"}`;
}

async function insertArticle(slug, { published_at, created_at }) {
  await sql`
    insert into articles (title, source, category, url, published_at, created_at)
    values (${"Título " + slug}, 'Observador', 'Geral', ${PREFIX + slug}, ${published_at}, ${created_at})
  `;
}

describe("moveOldArticlesToArchive", () => {
  beforeEach(cleanup);
  afterEach(cleanup);

  test("moves week-old articles (by published_at, or created_at when null) and keeps recent ones", async () => {
    await insertArticle("old", { published_at: old, created_at: recent });
    await insertArticle("old-null-published", { published_at: null, created_at: old });
    await insertArticle("recent", { published_at: recent, created_at: old });

    const moved = await moveOldArticlesToArchive(cutoff);

    expect(moved).toBe(2);
    const left = await sql`select url from articles where url like ${PREFIX + "%"} order by url`;
    expect(left.map((r) => r.url)).toEqual([PREFIX + "recent"]);

    const archived = await sql`
      select url, title, source, category, published_at, created_at, archived_at
      from headline_archive where url like ${PREFIX + "%"} order by url
    `;
    expect(archived.map((r) => r.url)).toEqual([PREFIX + "old", PREFIX + "old-null-published"]);
    expect(archived[0]).toMatchObject({ title: "Título old", source: "Observador", category: "Geral" });
    expect(archived[0].published_at.toISOString()).toBe(old);
    expect(archived[1].published_at).toBe(null);
    expect(archived[1].created_at.toISOString()).toBe(old);
    expect(archived[0].archived_at).toBeInstanceOf(Date);
  });

  test("finding when the archive started doesn't read the whole archive", async () => {
    // syncEditions asks this every 15 minutes, forever; the archive grows by
    // ~840k rows a year, so it must be an index lookup, not a table scan.
    await sql`
      insert into headline_archive (url, title, source, archived_at)
      select ${PREFIX} || 'bulk-' || g, 'Título', 'Observador', now() - g * interval '1 minute'
      from generate_series(1, 5000) g
    `;
    await sql`analyze headline_archive`;

    const [plan] = await sql`explain (format json) select min(archived_at) from headline_archive`;
    const text = JSON.stringify(plan);

    expect(text).not.toContain('"Seq Scan"');
  });

  test("an article a feed re-adds is moved again without error and archived only once", async () => {
    await insertArticle("straggler", { published_at: old, created_at: recent });
    await moveOldArticlesToArchive(cutoff);
    await insertArticle("straggler", { published_at: old, created_at: recent });

    const movedAgain = await moveOldArticlesToArchive(cutoff);

    expect(movedAgain).toBe(1);
    const archived = await sql`select count(*)::int as n from headline_archive where url = ${PREFIX + "straggler"}`;
    expect(archived[0].n).toBe(1);
  });
});
