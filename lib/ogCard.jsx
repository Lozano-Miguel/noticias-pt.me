// Shared layout for the Open Graph images (app/opengraph-image.js and
// app/newsletter/opengraph-image.js), rendered by next/og at build time.
// Uses next/og's bundled Geist font (the site's body font): no font files to
// ship and no network fetch during the Docker build.

export const OG_SIZE = { width: 1200, height: 630 };

export function OgCard({ eyebrow, title, subtitle, children }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#ffffff",
        padding: "64px 80px 56px",
        color: "#18181b",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 24,
            letterSpacing: 6,
            textTransform: "uppercase",
            color: "#a1a1aa",
          }}
        >
          {eyebrow}
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 104, letterSpacing: -3, lineHeight: 1 }}>
          {title}
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 36, lineHeight: 1.35, color: "#71717a" }}>
          {subtitle}
        </div>
        {children}
      </div>
      <div
        style={{
          display: "flex",
          borderTop: "2px solid #e4e4e7",
          paddingTop: 24,
          fontSize: 28,
          color: "#a1a1aa",
        }}
      >
        noticias-pt.me
      </div>
    </div>
  );
}
