import { escapeHtml } from "./escapeHtml";
import { sign } from "./unsubscribeToken";

// Shared by the 8am send job and the /newsletter page preview, so the
// preview is always exactly what subscribers receive. Lives in lib/ (not in
// the send route) because the route creates a Resend client at import time.

export const NEWSLETTER_FROM = "Notícias PT <resumo@noticias-pt.me>";

export function newsletterSubject(dateLabel) {
  return "Resumo do Dia — " + dateLabel;
}

const SITE_URL = "https://noticias-pt.me";
const SANS =
  "ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',Times,serif";

function pointRows(points) {
  return points
    .map((p, i) => {
      const isLast = i === points.length - 1;
      const cell = `padding:12px 0;${isLast ? "" : "border-bottom:1px solid #f4f4f5;"}`;
      const text = p.url
        ? `<a href="${escapeHtml(p.url)}" style="color:#18181b;text-decoration:underline;text-underline-offset:3px;">${p.text}</a>`
        : p.text;
      return `<tr>
              <td valign="top" width="24" style="${cell}font-family:${SANS};font-size:12px;font-weight:700;line-height:22px;color:#d4d4d8;">${i + 1}</td>
              <td valign="top" style="${cell}font-family:${SANS};font-size:14px;line-height:1.6;color:#3f3f46;">${text}</td>
            </tr>`;
    })
    .join("");
}

// Inline styles and tables only: Gmail strips <style> blocks and Outlook
// ignores most modern layout CSS. The look mirrors components/ResumoDoDia.jsx.
export function buildEmailHTML(summary, { dateLabel, unsubscribeEmail, preview = false }) {
  const points = (Array.isArray(summary?.points) ? summary.points : [])
    .slice(0, 5)
    .map((p) => ({
      text: escapeHtml(p?.text ?? ""),
      url: typeof p?.url === "string" && p.url ? p.url : null,
    }));

  const linkStyle = "color:#71717a;text-decoration:underline;text-underline-offset:3px;";

  // The preview is public, so it must never carry a working (signed)
  // unsubscribe link: show the label as plain text instead.
  const unsubscribe = preview
    ? `<span>Remover da newsletter</span>`
    : `<a href="${SITE_URL}/api/newsletter/unsubscribe?email=${encodeURIComponent(
        unsubscribeEmail,
      )}&sig=${sign(unsubscribeEmail)}" style="${linkStyle}">Remover da newsletter</a>`;

  return `<!doctype html>
<html lang="pt-PT">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>Notícias PT — Resumo do Dia</title>${preview ? '\n    <base target="_blank">' : ""}
  </head>
  <body style="margin:0;padding:0;background:#ffffff;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
            <tr>
              <td style="font-family:${SERIF};font-size:22px;font-weight:500;color:#18181b;">Notícias PT</td>
            </tr>
            <tr>
              <td style="padding-top:24px;font-family:${SANS};font-size:11px;font-weight:500;letter-spacing:0.15em;text-transform:uppercase;color:#a1a1aa;">Resumo do Dia</td>
            </tr>
            <tr>
              <td style="padding-top:2px;font-family:${SANS};font-size:12px;color:#a1a1aa;">${escapeHtml(dateLabel)}</td>
            </tr>
            <tr>
              <td style="padding-top:8px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            ${pointRows(points)}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding-top:12px;font-family:${SANS};font-size:12px;color:#a1a1aa;">Gerado por IA — Apenas informativo</td>
            </tr>
            <tr>
              <td style="padding-top:24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="border-top:1px solid #e4e4e7;padding-top:16px;font-family:${SANS};font-size:12px;line-height:1.7;color:#71717a;">
                      Alguém te reencaminhou este email? Subscreve em <a href="${SITE_URL}/newsletter" style="${linkStyle}">noticias-pt.me/newsletter</a>.<br />
                      <a href="${SITE_URL}" style="${linkStyle}">Notícias PT</a> · ${unsubscribe}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
