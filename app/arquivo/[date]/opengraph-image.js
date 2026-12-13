import { ImageResponse } from "next/og";
import { editionDateLabels, isValidEditionDate } from "../../../lib/arquivoFormat.js";
import { OG_SIZE, OgCard } from "../../../lib/ogCard.jsx";

export const alt = "Resumo do Dia — Notícias PT";
export const size = OG_SIZE;
export const contentType = "image/png";

// Built from the URL alone, no DB read: an unknown date still gets a card,
// and a malformed one gets the generic arquivo card instead of an error.
export default async function Image({ params }) {
  const { date } = await params;

  if (!isValidEditionDate(date)) {
    return new ImageResponse(
      <OgCard eyebrow="Notícias PT · Arquivo" title="Arquivo" subtitle="Todos os Resumos do Dia, um por manhã." />,
      size,
    );
  }

  const labels = editionDateLabels(date);
  return new ImageResponse(
    (
      <OgCard
        eyebrow="Notícias PT · Resumo do Dia"
        title={`${labels.day} de ${labels.monthLong}`}
        subtitle={`${labels.weekdayLong}, ${labels.year}. O que aconteceu em Portugal, em cinco pontos.`}
      />
    ),
    size,
  );
}
