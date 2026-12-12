import sql from "./db";
import { firstSentence, isValidEditionDate } from "./arquivoFormat.js";
import { outletName } from "./outlets.js";
import { parsePoints } from "./summarize";

// What the /arquivo pages read. Only stored rows: no Groq, no number
// crunching, never headline_archive (lib/editions.js does the work in the
// background).

// Editions before tracking started have only the 5 AI points. Google is wary
// of thin AI pages, and ~150 of them could weigh on the whole site, so they
// stay out of the index (and the sitemap) while still being linked for
// people. Flip to true to index them too.
export const INDEX_EDITIONS_WITHOUT_NUMBERS = false;

const byCountThenName = (a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt");

function toPoints(raw) {
  return parsePoints(raw)
    .slice(0, 5)
    .map((p) => {
      // Some feeds (Notícias ao Minuto) wrap their links in whitespace.
      const url = typeof p?.url === "string" && p.url.trim() ? p.url.trim() : null;
      return { text: String(p?.text ?? "").trim(), url, outlet: outletName(url) };
    })
    .filter((p) => p.text);
}

export async function listEditions(db = sql) {
  const rows = await db`
    select e.edition_date::text as date,
           (row_number() over (order by e.edition_date))::int as number,
           e.article_count,
           e.top_story ->> 'title' as top_title,
           s.points,
           s.content
    from editions e
    join summaries s on s.id = e.summary_id
    order by e.edition_date desc
  `;
  return rows.map((row) => ({
    date: row.date,
    number: row.number,
    articleCount: row.article_count,
    headline: row.top_title || firstSentence(toPoints(row.points)[0]?.text || row.content || ""),
  }));
}

// "Esta semana" = those of the newest 7 editions that have numbers. Not "the
// newest 7 with numbers": if numbers ever stopped being computed, that would
// reach back weeks and still call itself this week.
export async function getWeekStats(db = sql) {
  const rows = await db`
    select article_count, names
    from (select article_count, names, edition_date from editions order by edition_date desc limit 7) recent
    where article_count is not null
  `;
  if (rows.length === 0) return null;

  const totals = new Map();
  let articleCount = 0;
  for (const row of rows) {
    articleCount += row.article_count;
    for (const { name, count } of row.names ?? []) totals.set(name, (totals.get(name) ?? 0) + count);
  }
  const names = [...totals]
    .map(([name, count]) => ({ name, count }))
    .sort(byCountThenName)
    .slice(0, 5);
  return { articleCount, names };
}

export async function getEdition(date, db = sql) {
  if (!isValidEditionDate(date)) return null;

  const [row] = await db`
    select e.edition_date::text as date,
           e.article_count, e.source_count, e.top_story, e.names,
           s.points, s.content,
           (select count(*)::int from editions x where x.edition_date <= e.edition_date) as number,
           (select max(edition_date)::text from editions x where x.edition_date < e.edition_date) as prev_date,
           (select min(edition_date)::text from editions x where x.edition_date > e.edition_date) as next_date,
           (select max(edition_date)::text from editions x where x.edition_date <= e.edition_date - 7) as week_back_date,
           (select max(edition_date)::text from editions x where x.edition_date <= e.edition_date - 30) as month_back_date,
           (select min(edition_date)::text from editions x where x.article_count is not null) as first_stats_date
    from editions e
    join summaries s on s.id = e.summary_id
    where e.edition_date = ${date}
  `;
  if (!row) return null;

  return {
    date: row.date,
    number: row.number,
    points: toPoints(row.points),
    content: row.content ?? "",
    articleCount: row.article_count,
    sourceCount: row.source_count,
    topStory: row.top_story ?? null,
    names: (row.names ?? []).slice(0, 5),
    prevDate: row.prev_date,
    nextDate: row.next_date,
    weekBackDate: row.week_back_date,
    monthBackDate: row.month_back_date,
    firstStatsDate: row.first_stats_date,
    indexable: row.article_count !== null || INDEX_EDITIONS_WITHOUT_NUMBERS,
  };
}

// Page loaders: a DB failure renders a short "unavailable" line instead of a
// crash (and must not look like a 404), as /newsletter does.
export async function loadArquivoIndex() {
  try {
    const [editions, week] = await Promise.all([listEditions(), getWeekStats()]);
    return { editions, week, failed: false };
  } catch (error) {
    console.error("arquivo: index failed:", error);
    return { editions: [], week: null, failed: true };
  }
}

export async function loadEdition(date) {
  if (!isValidEditionDate(date)) return { edition: null, failed: false };
  try {
    return { edition: await getEdition(date), failed: false };
  } catch (error) {
    console.error(`arquivo: edition ${date} failed:`, error);
    return { edition: null, failed: true };
  }
}
