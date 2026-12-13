import { describe, test, expect, beforeEach, afterEach } from "vitest";
import sql from "../db.js";
import { listEditions, getWeekStats, getEdition, loadEdition } from "../arquivoData.js";

// Integration tests against the throwaway Postgres (see CLAUDE.md).
const MARK = "TEST-ARQUIVO";

// Deletes only the editions of this file's own summaries, never real ones.
async function cleanup() {
  await sql`delete from editions where summary_id in (select id from summaries where content like ${MARK + "%"})`;
  await sql`delete from summaries where content like ${MARK + "%"}`;
}

async function seedEdition(date, { content = MARK, points = [], numbers = null } = {}) {
  const [summary] = await sql`
    insert into summaries (content, points) values (${content}, ${sql.json(points)}) returning id
  `;
  await sql`
    insert into editions (edition_date, summary_id, article_count, source_count, top_story, names, stats_computed_at)
    values (
      ${date}, ${summary.id},
      ${numbers?.articleCount ?? null}, ${numbers?.sourceCount ?? null},
      ${numbers?.topStory ? sql.json(numbers.topStory) : null},
      ${numbers ? sql.json(numbers.names) : null},
      ${numbers ? new Date() : null}
    )
  `;
}

const topStory = {
  title: "Parlamento aprova OE",
  sources: [
    { source: "Público", url: "https://www.publico.pt/oe" },
    { source: "Observador", url: "https://observador.pt/oe" },
    { source: "ECO Sapo", url: "https://eco.sapo.pt/oe" },
  ],
};

describe("arquivo data", () => {
  beforeEach(async () => {
    await cleanup();
    await seedEdition("2026-03-01", { points: [{ text: "Início do arquivo. Mais.", url: null }] });
    await seedEdition("2026-03-08", { content: `${MARK} Primeira frase. Segunda.`, points: [] });
    // points stored as a JSON *string* inside jsonb, as some old rows may be
    await seedEdition("2026-03-09", {
      points: JSON.stringify([
        { text: "Ponto sem link.", url: null },
        { text: "Ponto com link. Mais.", url: "https://www.publico.pt/x" },
      ]),
      numbers: {
        articleCount: 1200,
        sourceCount: 9,
        topStory,
        names: [
          { name: "Montenegro", count: 40 },
          { name: "Benfica", count: 30 },
          { name: "Lisboa", count: 20 },
          { name: "IPMA", count: 10 },
          { name: "Trump", count: 9 },
          { name: "Sporting", count: 8 },
        ],
      },
    });
    await seedEdition("2026-03-10", {
      points: [{ text: "Hoje. Muito.", url: "\n      https://eco.sapo.pt/y  " }], // padded like Notícias ao Minuto links
      numbers: { articleCount: 1300, sourceCount: 10, topStory: null, names: [{ name: "Montenegro", count: 50 }, { name: "Sporting", count: 45 }] },
    });
  });
  afterEach(cleanup);

  test("lists editions newest first, each with the day's top three names when it has numbers", async () => {
    expect(await listEditions()).toEqual([
      { date: "2026-03-10", articleCount: 1300, topNames: ["Montenegro", "Sporting"] },
      { date: "2026-03-09", articleCount: 1200, topNames: ["Montenegro", "Benfica", "Lisboa"] },
      { date: "2026-03-08", articleCount: null, topNames: [] },
      { date: "2026-03-01", articleCount: null, topNames: [] },
    ]);
  });

  test("this week's numbers add up the recent editions that have them", async () => {
    expect(await getWeekStats()).toEqual({
      articleCount: 2500,
      names: [
        { name: "Montenegro", count: 90 },
        { name: "Sporting", count: 53 },
        { name: "Benfica", count: 30 },
        { name: "Lisboa", count: 20 },
        { name: "IPMA", count: 10 },
      ],
    });
  });

  test("this week's numbers are null when no recent edition has numbers", async () => {
    await sql`
      delete from editions
      where article_count is not null
        and summary_id in (select id from summaries where content like ${MARK + "%"})
    `;
    expect(await getWeekStats()).toBe(null);
  });

  test("an edition with numbers has its neighbours, outlets and top five names", async () => {
    const e = await getEdition("2026-03-09");
    expect(e).toMatchObject({
      date: "2026-03-09",
      number: 3,
      articleCount: 1200,
      sourceCount: 9,
      topStory,
      prevDate: "2026-03-08",
      nextDate: "2026-03-10",
      weekBackDate: "2026-03-01",
      monthBackDate: null,
      firstStatsDate: "2026-03-09",
      indexable: true,
    });
    expect(e.points).toEqual([
      { text: "Ponto sem link.", url: null, outlet: null },
      { text: "Ponto com link. Mais.", url: "https://www.publico.pt/x", outlet: "Público" },
    ]);
    expect(e.names.map((n) => n.name)).toEqual(["Montenegro", "Benfica", "Lisboa", "IPMA", "Trump"]);
  });

  test("an edition without numbers is not indexable and still knows when numbers start", async () => {
    const e = await getEdition("2026-03-08");
    expect(e).toMatchObject({
      articleCount: null,
      topStory: null,
      names: [],
      points: [],
      content: `${MARK} Primeira frase. Segunda.`,
      firstStatsDate: "2026-03-09",
      nextDate: "2026-03-09",
      indexable: false,
    });
  });

  test("point links are trimmed and still name their outlet", async () => {
    expect((await getEdition("2026-03-10")).points).toEqual([
      { text: "Hoje. Muito.", url: "https://eco.sapo.pt/y", outlet: "ECO Sapo" },
    ]);
  });

  test("unknown or malformed dates have no edition", async () => {
    expect(await getEdition("2026-03-07")).toBe(null);
    expect(await getEdition("2026-02-30")).toBe(null);
    expect(await getEdition("abc")).toBe(null);
  });

  test("cleanup only removes editions these tests created", async () => {
    const [real] = await sql`
      insert into summaries (content, points) values ('REAL-SENTINEL', ${sql.json([])}) returning id
    `;
    await sql`insert into editions (edition_date, summary_id) values ('2025-06-15', ${real.id})`;
    try {
      await cleanup();

      expect(await sql`select 1 from editions where edition_date = '2025-06-15'`).toHaveLength(1);
    } finally {
      await sql`delete from summaries where id = ${real.id}`; // cascades the sentinel edition
    }
  });

  test("loadEdition reports a bad date as missing, not as a failure", async () => {
    expect(await loadEdition("2026-02-30")).toEqual({ edition: null, failed: false });
  });
});
