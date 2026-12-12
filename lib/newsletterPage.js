import {
  buildEmailHTML,
  NEWSLETTER_FROM,
  newsletterSubject,
} from "./newsletterEmail";
import { getSubscriberCount } from "./subscribers";
import { getLatestSummary } from "./summarize";

function lisbonDateLabel(date) {
  // Pin Lisbon time: the container clock is UTC, which would show
  // yesterday's date for the first hour (two in summer) after midnight.
  return new Date(date).toLocaleDateString("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Lisbon",
  });
}

// Data for /newsletter. Each half fails independently: a failed summary read
// hides the preview but keeps the count and signup form; a failed count
// hides only the count line. The preview shows the newest stored summary
// and never generates one (the homepage and the 8am send do that), so page
// views can't cause AI calls.
export async function loadNewsletterPageData() {
  const [countResult, summaryResult] = await Promise.allSettled([
    getSubscriberCount(),
    getLatestSummary(),
  ]);

  if (countResult.status === "rejected") {
    console.error("newsletter page: subscriber count failed:", countResult.reason);
  }
  if (summaryResult.status === "rejected") {
    console.error("newsletter page: summary failed:", summaryResult.reason);
  }

  const summary = summaryResult.status === "fulfilled" ? summaryResult.value : null;
  const hasPoints = Array.isArray(summary?.points) && summary.points.length > 0;
  // Date the preview by when its summary was made, so the label and the
  // points always belong together.
  const dateLabel = lisbonDateLabel(summary?.created_at ?? Date.now());

  return {
    count: countResult.status === "fulfilled" ? countResult.value : null,
    previewHtml: hasPoints ? buildEmailHTML(summary, { dateLabel, preview: true }) : null,
    subject: newsletterSubject(dateLabel),
    from: NEWSLETTER_FROM,
  };
}
