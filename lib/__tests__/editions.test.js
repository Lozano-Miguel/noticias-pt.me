import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import sql from "../db.js";
import { syncEditions } from "../editions.js";
import { computeEditionStats } from "../headlineStats.js";

// Integration tests against the throwaway Postgres (see CLAUDE.md). Dates are
// in March 2026: Lisbon is UTC until DST starts at 01:00 UTC on 2026-03-29,
// then UTC+1, so the window and cutoff boundaries can be written in UTC.
const MARK = "TEST-EDITIONS";
const URL_PREFIX = "https://example.com/editions-test/";

// Deletes only what these tests created (editions of their own summaries,
// rows under their URL prefix): headline_archive is the only copy of old
// headlines, so a test pointed at the wrong database must never wipe it.
async function cleanup() {
  await sql`delete from editions where summary_id in (select id from summaries where content = ${MARK})`;
  await sql`delete from headline_archive where url like ${URL_PREFIX + "%"}`;
  await sql`delete from summaries where content = ${MARK}`;
  await sql`delete from articles where url like ${URL_PREFIX + "%"}`;
}

async function summaryAt(iso) {
  const [row] = await sql`
    insert into summaries (content, points, created_at)
    values (${MARK}, ${sql.json([])}, ${iso})
    returning id
  `;
  return row.id;
}

async function articleAt(slug, iso, source = "Observador") {
  await sql`
    insert into articles (title, source, url, published_at)
    values (${"Notícia sobre Lisboa " + slug}, ${source}, ${URL_PREFIX + slug}, ${iso})
  `;
}

async function archivedAt(slug, iso, archivedIso, source = "Público") {
  await sql`
    insert into headline_archive (url, title, source, published_at, archived_at)
    values (${URL_PREFIX + slug}, ${"Arquivada sobre Lisboa " + slug}, ${source}, ${iso}, ${archivedIso})
  `;
}

const edition = async (date) =>
  (await sql`select * from editions where edition_date = ${date}`)[0] ?? null;

describe("syncEditions", () => {
  beforeEach(cleanup);
  afterEach(cleanup);

  test("an edition is the newest summary made by 08:05 Lisbon that day", async () => {
    await summaryAt("2026-03-10T07:00:00Z");
    const sent = await summaryAt("2026-03-10T08:02:00Z");
    await summaryAt("2026-03-10T08:05:30Z"); // after the cutoff: a homepage visit, not the email

    await syncEditions({ now: new Date("2026-03-10T12:00:00Z") });

    expect((await edition("2026-03-10")).summary_id).toBe(sent);
  });

  test("today's edition only appears after 09:00 Lisbon, an hour after the send", async () => {
    await summaryAt("2026-03-11T06:00:00Z");

    await syncEditions({ now: new Date("2026-03-11T08:30:00Z") });
    expect(await edition("2026-03-11")).toBe(null);

    await syncEditions({ now: new Date("2026-03-11T09:01:00Z") });
    expect(await edition("2026-03-11")).not.toBe(null);
  });

  test("a send whose summary is saved late (slow Groq) still becomes the day's edition", async () => {
    await summaryAt("2026-03-11T04:00:00Z"); // a visitor's summary overnight
    await syncEditions({ now: new Date("2026-03-11T08:15:00Z") }); // the send's summary isn't committed yet
    const sent = await summaryAt("2026-03-11T08:00:00Z"); // committed ~08:20, dated by its transaction start

    await syncEditions({ now: new Date("2026-03-11T09:05:00Z") });

    expect((await edition("2026-03-11")).summary_id).toBe(sent);
  });

  test("numbers cover 08:00 the day before to 08:00 that day, Lisbon clock, across DST", async () => {
    await summaryAt("2026-03-29T06:00:00Z"); // 07:00 WEST
    await articleAt("too-early", "2026-03-28T07:59:00Z");
    await articleAt("first", "2026-03-28T08:00:00Z", "Público");
    await articleAt("last", "2026-03-29T06:59:00Z", "RTP Notícias"); // 07:59 WEST
    await articleAt("too-late", "2026-03-29T07:00:00Z"); // 08:00 WEST

    const result = await syncEditions({ now: new Date("2026-03-29T09:00:00Z") });

    const row = await edition("2026-03-29");
    expect(result).toEqual({ created: 1, computed: 1 });
    expect(row.article_count).toBe(2);
    expect(row.source_count).toBe(2);
    expect(row.stats_computed_at).toBeInstanceOf(Date);
    expect(Array.isArray(row.names)).toBe(true); // stored as jsonb, not a string
    expect(row.names[0]).toEqual({ name: "Lisboa", count: 2 });
  });

  test("windows older than the data still held are left without numbers until the archive covers them", async () => {
    await summaryAt("2026-03-29T06:00:00Z");
    const now = new Date("2026-04-10T09:00:00Z");

    await syncEditions({ now }); // archive empty: coverage starts at now − 7 days + 1 hour
    expect((await edition("2026-03-29")).stats_computed_at).toBe(null);

    await archivedAt("a", "2026-03-28T12:00:00Z", "2026-04-01T00:00:00Z");
    await archivedAt("b", "2026-03-29T05:00:00Z", "2026-04-01T00:00:00Z");
    await articleAt("b", "2026-03-29T05:00:00Z"); // same URL as an archive row: counted once

    await syncEditions({ now });

    expect((await edition("2026-03-29")).article_count).toBe(2);
  });

  test("a covered window with no headlines is marked computed with no numbers", async () => {
    await summaryAt("2026-03-29T06:00:00Z");

    await syncEditions({ now: new Date("2026-03-29T09:00:00Z") });

    const row = await edition("2026-03-29");
    expect(row.stats_computed_at).toBeInstanceOf(Date);
    expect(row.article_count).toBe(null);
    expect(row.top_story).toBe(null);
    expect(row.names).toBe(null);
  });

  test("a run whose ingestion failed records editions but leaves the numbers for a later run", async () => {
    await summaryAt("2026-03-29T06:00:00Z");
    await articleAt("first", "2026-03-28T08:00:00Z");
    const now = new Date("2026-03-29T09:00:00Z");

    const failedRun = await syncEditions({ now, computeNumbers: false });
    expect(failedRun).toEqual({ created: 1, computed: 0 });
    expect((await edition("2026-03-29")).stats_computed_at).toBe(null);

    await syncEditions({ now });
    expect((await edition("2026-03-29")).article_count).toBe(1);
  });

  test("one edition failing to compute doesn't block the ones after it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await summaryAt("2026-03-28T06:00:00Z");
    await summaryAt("2026-03-29T06:00:00Z");
    await articleAt("a", "2026-03-27T12:00:00Z");
    await articleAt("b", "2026-03-28T12:00:00Z");
    const now = new Date("2026-03-29T09:00:00Z");
    let calls = 0;
    const flaky = (headlines) => {
      calls += 1;
      if (calls === 1) throw new Error("boom");
      return computeEditionStats(headlines);
    };

    const result = await syncEditions({ now, computeStats: flaky });

    expect(result.computed).toBe(1);
    expect((await edition("2026-03-28")).stats_computed_at).toBe(null); // retried next run
    expect((await edition("2026-03-29")).article_count).toBe(1);
    expect(console.error).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  test("overlapping runs create one edition and compute its numbers once", async () => {
    await summaryAt("2026-03-29T06:00:00Z");
    await articleAt("first", "2026-03-28T08:00:00Z");
    const now = new Date("2026-03-29T09:00:00Z");

    const results = await Promise.all([syncEditions({ now }), syncEditions({ now })]);

    const rows = await sql`select stats_computed_at from editions where edition_date = '2026-03-29'`;
    expect(rows).toHaveLength(1);
    expect(results[0].created + results[1].created).toBe(1);
    expect(results[0].computed + results[1].computed).toBe(1);

    await syncEditions({ now });
    const [again] = await sql`select stats_computed_at from editions where edition_date = '2026-03-29'`;
    expect(again.stats_computed_at.getTime()).toBe(rows[0].stats_computed_at.getTime());
  });

  test("cleanup only removes rows these tests created, never real editions or archived headlines", async () => {
    const [real] = await sql`
      insert into summaries (content, points, created_at)
      values ('REAL-SENTINEL', ${sql.json([])}, '2025-06-15T07:00:00Z') returning id
    `;
    await sql`insert into editions (edition_date, summary_id) values ('2025-06-15', ${real.id})`;
    await sql`insert into headline_archive (url, title, source) values ('https://example.com/real-sentinel', 'Real', 'Observador')`;
    try {
      await cleanup();

      expect(await sql`select 1 from editions where edition_date = '2025-06-15'`).toHaveLength(1);
      expect(await sql`select 1 from headline_archive where url = 'https://example.com/real-sentinel'`).toHaveLength(1);
    } finally {
      await sql`delete from headline_archive where url = 'https://example.com/real-sentinel'`;
      await sql`delete from summaries where id = ${real.id}`; // cascades the sentinel edition
    }
  });
});
