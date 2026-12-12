import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "../lib/ogCard.jsx";

export const alt = "Notícias PT — todas as notícias de Portugal num só lugar";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgCard
        eyebrow="Agregador de notícias"
        title="Notícias PT"
        subtitle="Todas as notícias de Portugal num só lugar."
      />
    ),
    size,
  );
}
