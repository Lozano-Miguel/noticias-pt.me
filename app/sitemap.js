import { INDEX_EDITIONS_WITHOUT_NUMBERS, listEditions } from "../lib/arquivoData.js";

// Reads the editions on every request, so new days appear without a rebuild
// and the Docker build never needs a database.
export const dynamic = "force-dynamic";

const SITE = "https://noticias-pt.me";

const STATIC_PAGES = [
  { url: SITE, changeFrequency: "hourly", priority: 1 },
  { url: `${SITE}/newsletter`, changeFrequency: "daily", priority: 0.8 },
  { url: `${SITE}/arquivo`, changeFrequency: "daily", priority: 0.7 },
  { url: `${SITE}/sobre`, changeFrequency: "monthly", priority: 0.5 },
];

export default async function sitemap() {
  let editions = [];
  try {
    editions = await listEditions();
  } catch (error) {
    console.error("sitemap: editions failed:", error);
  }

  // Same rule as the pages' robots tag: Resumo-only editions stay out.
  const editionPages = editions
    .filter((e) => e.articleCount !== null || INDEX_EDITIONS_WITHOUT_NUMBERS)
    .map((e) => ({ url: `${SITE}/arquivo/${e.date}`, changeFrequency: "yearly", priority: 0.4 }));

  return [...STATIC_PAGES, ...editionPages];
}
