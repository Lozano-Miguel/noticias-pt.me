import Parser from "rss-parser";
import sql from "./db";

function stripCDATA(str) {
  if (!str) return null;
  return str.replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1").trim();
}

function getTimeZoneOffsetMs(date, timeZone) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const tzName = dtf
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;

  // Examples: "GMT+1", "GMT+01:00", "GMT"
  const m = tzName?.match(/^GMT(?:(\+|-)(\d{1,2})(?::?(\d{2}))?)?$/);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  const hours = m[2] ? Number(m[2]) : 0;
  const minutes = m[3] ? Number(m[3]) : 0;
  return sign * (hours * 60 + minutes) * 60 * 1000;
}

function parseLisbonNaiveDateTimeToISOString(pubDate) {
  // pubDate format: YYYY-MM-DD HH:MM:SS (no timezone)
  const [datePart, timePart] = pubDate.trim().split(" ");
  const [y, mo, d] = datePart.split("-").map(Number);
  const [hh, mm, ss] = timePart.split(":").map(Number);

  // Treat the provided clock time as Europe/Lisbon local time (with DST),
  // then convert to an absolute UTC instant.
  const assumedUtc = new Date(Date.UTC(y, mo - 1, d, hh, mm, ss));
  const offsetMs = getTimeZoneOffsetMs(assumedUtc, "Europe/Lisbon");
  return new Date(assumedUtc.getTime() - offsetMs).toISOString();
}

function parsePubDate(pubDate, sourceName) {
  if (!pubDate) return null;
  // If format is YYYY-MM-DD HH:MM:SS with no timezone, treat as Europe/Lisbon
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(pubDate.trim())) {
    return parseLisbonNaiveDateTimeToISOString(pubDate);
  }

  const ms = Date.parse(pubDate);
  if (Number.isNaN(ms)) return null;

  // RTP Notícias RSS consistently comes in one hour ahead of the true
  // instant. A fixed one-hour subtraction is only correct while Lisbon is
  // in DST (WEST, UTC+1); during winter (WET, UTC+0) it overcorrects. Use
  // the actual Europe/Lisbon UTC offset for this date so the correction
  // tracks DST instead of assuming it's always in effect.
  let normalizedMs = ms;
  if (sourceName === "RTP Notícias") {
    const offsetMs = getTimeZoneOffsetMs(new Date(ms), "Europe/Lisbon");
    normalizedMs = ms - offsetMs;
  }

  return new Date(normalizedMs).toISOString();
}

const parser = new Parser({
  timeout: 10000,
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
    ],
  },
});

async function fetchAndSave(source) {
  const feed = await parser.parseURL(source.url);

  let saved = 0;
  let failed = 0;

  for (const item of feed.items ?? []) {
    const article = {
      title: stripCDATA(item.title),
      description: stripCDATA(
        item.contentSnippet || item.content || null,
      ),
      url: item.link,
      image_url:
        item.enclosure?.url ||
        item.mediaContent?.$.url ||
        item.mediaThumbnail?.$.url ||
        null,
      published_at: item.pubDate ? parsePubDate(item.pubDate, source.name) : null,
      source: source.name,
      category: source.category,
      is_paywall: source.is_paywall === true ? true : false,
    };

    try {
      await sql`
        insert into articles (
          title,
          description,
          url,
          image_url,
          published_at,
          source,
          category,
          is_paywall
        ) values (
          ${article.title},
          ${article.description},
          ${article.url},
          ${article.image_url},
          ${article.published_at},
          ${article.source},
          ${article.category},
          ${article.is_paywall}
        )
        on conflict (url) do update
        set
          title = excluded.title,
          description = excluded.description,
          image_url = excluded.image_url,
          published_at = excluded.published_at,
          source = excluded.source,
          category = excluded.category,
          is_paywall = excluded.is_paywall
      `;
      console.log(article.title);
      saved++;
    } catch (error) {
      console.error("fetchAndSave upsert error:", error.message);
      failed++;
    }
  }

  return { saved, failed };
}

export { parsePubDate };
export default fetchAndSave;
