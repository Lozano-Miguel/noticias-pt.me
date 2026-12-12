import {
  buildEmailHTML,
  NEWSLETTER_FROM,
  newsletterSubject,
} from "./newsletterEmail";
import { getSubscriberCount } from "./subscribers";
import { getOrCreateSummary } from "./summarize";

// Data for /newsletter. Each half fails independently: a Groq outage hides
// the preview but keeps the count and signup form; a DB hiccup on the count
// hides only the count line. The summary itself is cached for 3h behind an
// advisory lock (lib/summarize.js), so page views never add Groq calls.
export async function loadNewsletterPageData() {
  // Pin Lisbon time: the container clock is UTC, which would show
  // yesterday's date for the first hour (two in summer) after midnight.
  const dateLabel = new Date().toLocaleDateString("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Lisbon",
  });

  const [countResult, summaryResult] = await Promise.allSettled([
    getSubscriberCount(),
    getOrCreateSummary(),
  ]);

  if (countResult.status === "rejected") {
    console.error("newsletter page: subscriber count failed:", countResult.reason);
  }
  if (summaryResult.status === "rejected") {
    console.error("newsletter page: summary failed:", summaryResult.reason);
  }

  const summary = summaryResult.status === "fulfilled" ? summaryResult.value : null;
  const hasPoints = Array.isArray(summary?.points) && summary.points.length > 0;

  return {
    count: countResult.status === "fulfilled" ? countResult.value : null,
    previewHtml: hasPoints ? buildEmailHTML(summary, { dateLabel, preview: true }) : null,
    subject: newsletterSubject(dateLabel),
    from: NEWSLETTER_FROM,
  };
}
