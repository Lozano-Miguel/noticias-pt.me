import sql from "../../../../lib/db";
import { verify } from "../../../../lib/unsubscribeToken";
import { escapeHtml } from "../../../../lib/escapeHtml";

function page(title, body) {
  return `<!doctype html>
<html lang="pt-PT">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} — Notícias PT</title>
  </head>
  <body style="margin:0;padding:32px 16px;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#ffffff;color:#111827;">
    <div style="max-width:600px;margin:0 auto;">
      ${body}
      <div style="margin-top:12px;font-size:12px;color:#6b7280;">Notícias PT • noticias-pt.me</div>
    </div>
  </body>
</html>`;
}

function badRequestPage(message) {
  return new Response(page("Newsletter", `<div style="font-size:18px;font-weight:700;">${escapeHtml(message)}</div>`), {
    status: 400,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const email = (searchParams.get("email") || "").trim();
  const sig = (searchParams.get("sig") || "").trim();

  // Namespaced with "confirm:" so this token can't be replayed against the
  // unsubscribe endpoint (which signs the bare email), and vice versa.
  if (!verify(`confirm:${email}`, sig)) {
    return badRequestPage("Link de confirmação inválido ou expirado.");
  }

  await sql`
    update newsletter_subscribers
    set active = true,
        confirmed_at = now()
    where email = ${email}
  `;

  const html = page(
    "Subscrição confirmada",
    `<div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">Subscrição confirmada com sucesso!</div>
     <div style="margin-top:8px;font-size:14px;color:#374151;">Vais começar a receber o Resumo do Dia para <strong>${escapeHtml(email)}</strong>.</div>`,
  );

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
