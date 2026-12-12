import { NextResponse } from "next/server";
import { Resend } from 'resend'

import sql from "../../../../lib/db";
import {
  buildEmailHTML,
  NEWSLETTER_FROM,
  newsletterSubject,
} from "../../../../lib/newsletterEmail";
import { getOrCreateSummary } from "../../../../lib/summarize";

const resend = new Resend(process.env.RESEND_API_KEY)

export async function GET(request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json({ error: "missing_resend_api_key" }, { status: 500 });
    }

    const summary = await getOrCreateSummary();
    const dateLabel = new Date().toLocaleDateString("pt-PT", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

    const subscribers = await sql`
      select email
      from newsletter_subscribers
      where active = true and confirmed_at is not null
    `;

    const list = Array.isArray(subscribers) ? subscribers : [];
    let sent = 0;
    let failed = 0;

    const dateString = dateLabel;

    const emailBatch = list
      .filter((subscriber) => typeof subscriber?.email === "string" && subscriber.email)
      .map((subscriber) => ({
        from: NEWSLETTER_FROM,
        to: subscriber.email,
        subject: newsletterSubject(dateString),
        html: buildEmailHTML(summary, {
          dateLabel,
          unsubscribeEmail: subscriber.email,
        }),
      }));

    const chunkArray = (arr, size) =>
      arr.reduce((chunks, item, i) => {
        if (i % size === 0) chunks.push([]);
        chunks[chunks.length - 1].push(item);
        return chunks;
      }, []);

    const chunks = chunkArray(emailBatch, 100);

    for (const chunk of chunks) {
      const { error } = await resend.batch.send(chunk);
      if (error) console.error("Batch send error:", error);
      if (!error) {
        sent += chunk.length;
      } else {
        failed += chunk.length;
      }
      if (chunks.length > 1) await new Promise((r) => setTimeout(r, 1000));
    }

    return NextResponse.json({ success: true, sent, failed });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message ?? "internal_error" },
      { status: 500 }
    );
  }
}

