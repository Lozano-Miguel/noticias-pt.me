import sql from "./db";
import { GROQ_MODEL, GROQ_REASONING_EFFORT } from "./groqModel";

export function parsePoints(points) {
  let parsed = [];

  if (points) {
    if (typeof points === "string") {
      try {
        parsed = JSON.parse(points);
      } catch {
        parsed = [];
      }
    } else if (Array.isArray(points)) {
      parsed = points;
    }
  }

  return parsed;
}

export const findMatchingArticle = async (pointText) => {
  try {
    const stopwords = ['para','como','mais','pelo','pela','este','esta',
      'esse','essa','entre','quando','sobre','após','numa','com','que',
      'por','uma','dos','das','nos','nas','num','foram','está','isso']

    const words = pointText
      .toLowerCase()
      .replace(/[^a-záàâãéèêíïóôõöúüçñ\s]/gi, '')
      .split(/\s+/)
      .filter(w => w.length > 4 && !stopwords.includes(w))
      .slice(0, 3)

    if (words.length === 0) return null

    const conditions = words.map((w, i) => `title ILIKE $${i + 1}`).join(' OR ')
    const params = words.map(w => `%${w}%`)

    // sql.unsafe is required here because the number of ILIKE conditions
    // (and thus $n placeholders) is dynamic, which the sql`` tagged-template
    // API can't express. It's still parameterized: `params` only ever fills
    // the $n slots above, never gets string-interpolated into `conditions`.
    const result = await sql.unsafe(
      `SELECT url FROM articles
       WHERE (${conditions})
       AND published_at > NOW() - INTERVAL '24 hours'
       ORDER BY published_at DESC
       LIMIT 1`,
      params
    )

    return result[0]?.url || null
  } catch (err) {
    console.error('Match error:', err.message)
    return null
  }
}

export async function matchSummaryPoints(text) {
  const points = (text || "")
    .split(/\d+\.\s/)
    .map((point) => point.trim())
    .filter(Boolean);

  const matchedPoints = [];

  for (const pointText of points) {
    const url = await findMatchingArticle(pointText);
    matchedPoints.push({ text: pointText, url });
  }

  return matchedPoints;
}

async function fetchCachedSummary(db, threeHoursAgo) {
  const existingSummaries = await db`
    select *
    from summaries
    where created_at >= ${threeHoursAgo}
    order by created_at desc
    limit 1
  `;

  if (!existingSummaries?.length) return null;

  const existingSummary = existingSummaries[0];
  const points = parsePoints(existingSummary?.points);

  return { ...existingSummary, points };
}

// Read-only: the newest stored summary, whatever its age, or null. For
// public pages (/newsletter) that must never trigger generation — a Groq
// call there holds the advisory lock and a pool connection per waiting
// request, so an unthrottled page could exhaust the pool if Groq hangs.
export async function getLatestSummary() {
  const rows = await sql`
    select *
    from summaries
    order by created_at desc
    limit 1
  `;
  if (!rows?.length) return null;
  return { ...rows[0], points: parsePoints(rows[0].points) };
}

// Arbitrary but fixed advisory lock key for the summary-generation critical
// section. hashtext() turns the human-readable name into a stable bigint so
// we don't have to hand-pick and remember a magic number, while still only
// ever locking on this one well-known key across the whole app.
const SUMMARY_GENERATION_LOCK_KEY = "summary_generation";

export async function getOrCreateSummary() {
  const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();

  // Fast path: avoid taking the advisory lock at all when a cached summary
  // already exists, which is the overwhelmingly common case.
  const cached = await fetchCachedSummary(sql, threeHoursAgo);
  if (cached) return cached;

  // Slow path: no cache hit. Multiple concurrent callers can reach this
  // point at once (e.g. N users hitting the homepage right as the 3h cache
  // expires). Serialize them with a Postgres advisory transaction lock so
  // only one caller at a time can generate + insert a new summary. The
  // `_xact_` variant releases automatically when the transaction ends, so
  // we don't need a matching unlock call.
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${SUMMARY_GENERATION_LOCK_KEY}))`;

    // Re-check inside the lock: by the time we acquire it, another caller
    // that got here first may have already inserted a fresh summary. If so,
    // use that instead of burning another Groq call and inserting a dup.
    const cachedAfterLock = await fetchCachedSummary(tx, threeHoursAgo);
    if (cachedAfterLock) return cachedAfterLock;

    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const articles = await tx`
      select title, source
      from articles
      where published_at >= ${sinceIso}
      order by published_at desc
      limit 80
    `;

    const prompt =
      "És um jornalista português sénior. Com base nas seguintes notícias " +
      "das últimas 24 horas, escreve um resumo do dia com exactamente 5 pontos " +
      "principais. Cada ponto deve ter no máximo 2 frases. Sé directo, " +
      "factual e usa um tom jornalístico sóbrio. Não uses emojis. " +
      "Responde apenas com os 5 pontos numerados, sem introdução nem conclusão.\n\n" +
      "Notícias:\n" +
      (articles ?? []).map((a) => `- ${a.title} (${a.source})`).join("\n");

    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
      throw new Error("Missing GROQ_API_KEY");
    }

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 2048,
        temperature: 0.3,
        reasoning_effort: GROQ_REASONING_EFFORT,
      }),
    });

    const result = await groqRes.json();
    if (!groqRes.ok) {
      throw new Error(result?.error?.message ?? "Groq request failed");
    }

    const text = result?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned an empty response");

    const points = await matchSummaryPoints(text);
    const createdAt = new Date().toISOString();

    await tx`
      insert into summaries (content, points)
      values (${text}, ${sql.json(points)})
    `;

    return { content: text, points, created_at: createdAt };
  });
}
