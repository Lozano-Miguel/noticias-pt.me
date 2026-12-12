import { describe, test, expect, beforeEach, afterEach } from "vitest";
import sql from "../db.js";
import { listEditions, getWeekStats, getEdition, loadEdition } from "../arquivoData.js";

// Integration tests against the throwaway Postgres (see CLAUDE.md).
const MARK = "TEST-ARQUIVO";

async function cleanup() {
  await sql`delete from editions`;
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

  test("lists editions newest first, numbered from the first, with a headline for each", async () => {
    expect(await listEditions()).toEqual([
      { date: "2026-03-10", number: 4, articleCount: 1300, headline: "Hoje." },
      { date: "2026-03-09", number: 3, articleCount: 1200, headline: "Parlamento aprova OE" },
      { date: "2026-03-08", number: 2, articleCount: null, headline: `${MARK} Primeira frase.` },
      { date: "2026-03-01", number: 1, articleCount: null, headline: "Início do arquivo." },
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
    await sql`delete from editions where article_count is not null`;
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

  test("loadEdition reports a bad date as missing, not as a failure", async () => {
    expect(await loadEdition("2026-02-30")).toEqual({ edition: null, failed: false });
  });
});
