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

  if (!verify(email, sig)) {
    return badRequestPage("Link de cancelamento inválido ou expirado.");
  }

  const html = page(
    "Cancelar subscrição",
    `<div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">Cancelar subscrição da newsletter?</div>
     <div style="margin-top:8px;font-size:14px;color:#374151;">Confirma que queres deixar de receber o resumo diário para <strong>${escapeHtml(email)}</strong>.</div>
     <form method="POST" style="margin-top:20px;">
       <input type="hidden" name="email" value="${escapeHtml(email)}" />
       <input type="hidden" name="sig" value="${escapeHtml(sig)}" />
       <button type="submit" style="background:#111827;color:#fff;border:none;border-radius:8px;padding:10px 16px;font-size:14px;cursor:pointer;">Confirmar cancelamento</button>
     </form>`,
  );

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function POST(request) {
  const form = await request.formData();
  const email = (form.get("email") || "").toString().trim();
  const sig = (form.get("sig") || "").toString().trim();

  if (!verify(email, sig)) {
    return badRequestPage("Link de cancelamento inválido ou expirado.");
  }

  await sql`
    update newsletter_subscribers
    set active = false
    where email = ${email}
  `;

  const html = page(
    "Newsletter",
    `<div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">Removido da newsletter com sucesso.</div>`,
  );

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
