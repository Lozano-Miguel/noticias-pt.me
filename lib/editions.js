import sql from "./db";
import { computeEditionStats } from "./headlineStats.js";

// An *edition* is the Resumo emailed at 08:00 Lisbon on a given day. Vault's
// cron fires the send at 08:00 Lisbon year-round (verified against production
// summaries, summer and winter), and summaries are cached for 3h, so the one
// emailed on day D is the newest summary created by 08:05 Lisbon on D. If the
// send time ever moves, this cutoff must move with it.
export const EDITION_CUTOFF_TIME = "08:05";

// Today's edition is only recorded (and its numbers computed) from the
// first run after 09:00, an hour after the send. Two reasons: the send's
// summary row is written inside a transaction that waits on Groq (no
// timeout), so at 08:15 it may not be visible yet and an older, unsent
// summary would be picked for good; and feeds that list a pre-08:00
// headline a few minutes late still get it counted.
export const EDITION_READY_TIME = "09:00";

// Every number on edition D's page covers the same news the email did: from
// 08:00 Lisbon on D−1 to 08:00 Lisbon on D, on the wall clock, so it is 23 or
// 25 hours long on DST change days.
export const WINDOW_TIME = "08:00";

// Runs from /api/fetch-feeds every 15 minutes. Never from a page: computing
// numbers is real work, and public pages must only read stored rows.
//
// `computeNumbers: false` (the route passes it when most sources failed this
// run, e.g. vault's Wi-Fi was down) still records editions but leaves the
// numbers for a run that reached most sources: numbers are stored once and
// never recomputed, so a day must not be frozen with headlines missing.
export async function syncEditions({
  now = new Date(),
  db = sql,
  computeNumbers = true,
  computeStats = computeEditionStats,
} = {}) {
  const nowIso = new Date(now).toISOString();

  // 1. One edition per morning email, from the first summary up to today
  //    (today only after EDITION_READY_TIME, see above).
  const created = await db`
    insert into editions (edition_date, summary_id)
    select distinct on (d) d, id
    from (
      select (created_at at time zone 'Europe/Lisbon')::date as d, id, created_at
      from summaries
      where (created_at at time zone 'Europe/Lisbon')::time <= ${EDITION_CUTOFF_TIME}::time
        and created_at <= ${nowIso}::timestamptz
    ) s
    where d < (${nowIso}::timestamptz at time zone 'Europe/Lisbon')::date
       or (${nowIso}::timestamptz at time zone 'Europe/Lisbon')::time >= ${EDITION_READY_TIME}::time
    order by d, created_at desc
    on conflict (edition_date) do nothing
    returning edition_date
  `;
  if (!computeNumbers) return { created: created.length, computed: 0 };

  // 2. Editions whose window has closed and is fully covered by the data we
  //    still hold. `articles` keeps 7 days; before that, headline_archive
  //    holds everything since its first move (min archived_at). Anything
  //    older than (first move − 7 days) was deleted before the archive
  //    existed, so those windows are incomplete and never get numbers.
  const pending = await db`
    select edition_date::text as edition_date,
           ((edition_date - 1) + ${WINDOW_TIME}::time) at time zone 'Europe/Lisbon' as window_start,
           (edition_date + ${WINDOW_TIME}::time) at time zone 'Europe/Lisbon' as window_end
    from editions
    where stats_computed_at is null
      and (edition_date + ${WINDOW_TIME}::time) at time zone 'Europe/Lisbon' <= ${nowIso}::timestamptz
      and ((edition_date - 1) + ${WINDOW_TIME}::time) at time zone 'Europe/Lisbon'
          >= coalesce((select min(archived_at) from headline_archive), ${nowIso}::timestamptz)
             - interval '7 days' + interval '1 hour'
    order by edition_date
  `;

  let computed = 0;
  for (const { edition_date, window_start, window_end } of pending) {
    // One edition failing must not block the ones after it (they come in
    // date order): log it, leave it uncomputed for the next run, move on.
    try {
      computed += await computeOne(db, computeStats, edition_date, window_start, window_end);
    } catch (error) {
      console.error(`editions: ${edition_date} failed:`, error instanceof Error ? error.message : error);
    }
  }

  return { created: created.length, computed };
}

async function computeOne(db, computeStats, edition_date, window_start, window_end) {
  // The same URL can be in both tables (a feed re-added an archived item):
  // count it once, preferring the live `articles` row.
  const headlines = await db`
    select distinct on (url) url, title, source, ts
    from (
      select url, title, source, coalesce(published_at, created_at) as ts, 0 as pref
      from articles
      where coalesce(published_at, created_at) >= ${window_start}
        and coalesce(published_at, created_at) < ${window_end}
      union all
      select url, title, source, coalesce(published_at, created_at) as ts, 1 as pref
      from headline_archive
      where coalesce(published_at, created_at) >= ${window_start}
        and coalesce(published_at, created_at) < ${window_end}
    ) h
    order by url, pref
  `;

  // `stats_computed_at is null` in each update makes overlapping runs safe:
  // the second one to arrive updates nothing.
  let updated;
  if (headlines.length === 0) {
    updated = await db`
      update editions set stats_computed_at = now()
      where edition_date = ${edition_date} and stats_computed_at is null
      returning edition_date
    `;
  } else {
    const stats = computeStats(headlines);
    updated = await db`
      update editions set
        article_count = ${stats.articleCount},
        source_count = ${stats.sourceCount},
        top_story = ${stats.topStory ? db.json(stats.topStory) : null},
        names = ${db.json(stats.names)},
        stats_computed_at = now()
      where edition_date = ${edition_date} and stats_computed_at is null
      returning edition_date
    `;
  }
  return updated.length;
}
