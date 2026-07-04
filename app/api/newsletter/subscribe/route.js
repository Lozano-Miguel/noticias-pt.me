import { NextResponse } from "next/server";
import { Resend } from "resend";

import sql from "../../../../lib/db";
import { isRateLimited } from "../../../../lib/ratelimit";
import { sign } from "../../../../lib/unsubscribeToken";

const resend = new Resend(process.env.RESEND_API_KEY);

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  const value = email.trim();
  if (!value) return false;
  if (value.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function buildConfirmationHTML(email) {
  const confirmUrl = `https://noticias-pt.me/api/newsletter/confirm?email=${encodeURIComponent(
    email,
  )}&sig=${sign(`confirm:${email}`)}`;

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Confirma a tua subscrição — Notícias PT</title>
  </head>
  <body style="margin:0;padding:0;background:#ffffff;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <div style="max-width:600px;margin:0 auto;padding:24px 16px;">
      <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">Confirma a tua subscrição</div>
      <div style="margin-top:8px;font-size:14px;color:#374151;">Falta só um passo para receberes o Resumo do Dia da Notícias PT.</div>
      <a href="${confirmUrl}" style="display:inline-block;margin-top:20px;background:#111827;color:#fff;border-radius:8px;padding:10px 16px;font-size:14px;text-decoration:none;">Confirmar subscrição</a>
      <div style="margin-top:22px;border-top:1px solid #e5e7eb;padding-top:14px;font-size:12px;color:#6b7280;">Se não pediste esta subscrição, ignora este email.</div>
    </div>
  </body>
</html>`;
}

export async function POST(request) {
  if (isRateLimited(request, { limit: 3, windowMs: 60 * 60 * 1000 })) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "invalid_email" }, { status: 400 });
    }

    // Insert unconfirmed; on conflict, only refresh the timestamp — never
    // flip an existing row back to active here, or a scripted resubscribe
    // could reactivate someone who explicitly unsubscribed.
    await sql`
      insert into newsletter_subscribers (email, active, confirmed_at)
      values (${email}, false, null)
      on conflict (email) do update
        set subscribed_at = now()
    `;

    const { error } = await resend.emails.send({
      from: "Notícias PT <resumo@noticias-pt.me>",
      to: email,
      subject: "Confirma a tua subscrição — Notícias PT",
      html: buildConfirmationHTML(email),
    });

    if (error) {
      console.error("POST /api/newsletter/subscribe: confirmation email failed:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/newsletter/subscribe failed:", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
