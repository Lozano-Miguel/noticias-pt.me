import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "../../lib/ogCard.jsx";

export const alt = "Resumo do Dia — a newsletter do Notícias PT";
export const size = OG_SIZE;
export const contentType = "image/png";

// Faint numbered rows echo the email's list of 5 points.
function Row({ n, width }) {
  return (
    <div style={{ display: "flex", alignItems: "center", marginTop: 14 }}>
      <div style={{ display: "flex", width: 40, fontSize: 26, color: "#d4d4d8" }}>{n}</div>
      <div style={{ display: "flex", width, height: 14, borderRadius: 7, background: "#f4f4f5" }} />
    </div>
  );
}

export default function Image() {
  return new ImageResponse(
    (
      <OgCard
        eyebrow="Notícias PT · Newsletter"
        title="Resumo do Dia"
        subtitle="As 5 notícias mais importantes, todas as manhãs no teu email."
      >
        <div style={{ display: "flex", flexDirection: "column", marginTop: 16 }}>
          <Row n={1} width={620} />
          <Row n={2} width={520} />
          <Row n={3} width={580} />
        </div>
      </OgCard>
    ),
    size,
  );
}
