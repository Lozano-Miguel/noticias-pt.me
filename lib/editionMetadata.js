import { editionDateLabels, firstSentence } from "./arquivoFormat.js";

// Metadata for /arquivo/[date]. Kept out of the page file so it can be unit
// tested (vitest doesn't parse JSX in .js page files).

const DESCRIPTION_MAX = 155;

function truncate(text, max = DESCRIPTION_MAX) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.]+$/, "");
  return `${base}…`;
}

export function editionMetadata(edition) {
  if (!edition) return { title: "Arquivo — Notícias PT" };

  const labels = editionDateLabels(edition.date);
  const title = `Resumo do Dia — ${labels.full} · Notícias PT`;
  const description = truncate(edition.points[0]?.text || firstSentence(edition.content || ""));
  const path = `/arquivo/${edition.date}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    // See INDEX_EDITIONS_WITHOUT_NUMBERS in lib/arquivoData.js.
    ...(edition.indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      title,
      description,
      url: `https://noticias-pt.me${path}`,
      siteName: "Notícias PT",
      locale: "pt_PT",
      type: "article",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
