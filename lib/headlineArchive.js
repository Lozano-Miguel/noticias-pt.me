import sql from "./db";

// Articles only live a week in `articles` (the homepage and filters want
// recent news), but the arquivo wants every headline for later stats. So the
// weekly cleanup *moves* old rows into a slim headline_archive instead of
// deleting them: one statement per fetch-feeds run, no extra per-item writes
// in the fetchers, which already re-upsert every feed item every 15 minutes.
//
// `on conflict do nothing`: some feeds keep listing old items, which the
// next fetch re-adds to `articles`; they get moved again and the archive
// keeps its first copy.
//
// Keep `cutoffIso` the first interpolated value: the fetch-feeds route test
// reads it from the mocked query's values[0].
export async function moveOldArticlesToArchive(cutoffIso, db = sql) {
  const rows = await db`
    with moved as (
      delete from articles
      where coalesce(published_at, created_at) < ${cutoffIso}
      returning url, title, source, category, published_at, created_at
    ), archived as (
      insert into headline_archive (url, title, source, category, published_at, created_at)
      select url, title, source, category, published_at, created_at from moved
      on conflict (url) do nothing
    )
    select count(*)::int as moved from moved
  `;
  return rows?.[0]?.moved ?? 0;
}
