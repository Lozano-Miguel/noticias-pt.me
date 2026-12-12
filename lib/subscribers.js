import sql from "./db";

// Same rule as the 8am send job (app/api/newsletter/send/route.js): only
// people who confirmed and haven't unsubscribed actually get the email, so
// only they count publicly. Unconfirmed signups would inflate the number.
export async function getSubscriberCount() {
  const rows = await sql`
    select count(*)::int as count
    from newsletter_subscribers
    where active = true and confirmed_at is not null
  `;
  return rows[0]?.count ?? 0;
}

export function subscriberCountLabel(count) {
  if (count <= 0) return "Sê o primeiro a subscrever.";
  if (count === 1) return "Junta-te ao primeiro subscritor.";
  return `Faz parte dos ${count} subscritores.`;
}
