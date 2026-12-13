import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "../../lib/ogCard.jsx";

export const alt = "Arquivo — todos os Resumos do Dia do Notícias PT";
export const size = OG_SIZE;
export const contentType = "image/png";

// Static: no DB read, so the Docker build stays database-free.
export default function Image() {
  return new ImageResponse(
    (
      <OgCard
        eyebrow="Notícias PT · Arquivo"
        title="Arquivo"
        subtitle="Todos os Resumos do Dia, um por manhã."
      />
    ),
    size,
  );
}
