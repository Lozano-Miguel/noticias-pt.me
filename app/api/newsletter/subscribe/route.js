import { NextResponse } from "next/server";

import sql from "../../../../lib/db";
import { isRateLimited } from "../../../../lib/ratelimit";

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  const value = email.trim();
  if (!value) return false;
  if (value.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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

    await sql`
      insert into newsletter_subscribers (email)
      values (${email})
      on conflict (email) do update
        set active = true,
            subscribed_at = now()
    `;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/newsletter/subscribe failed:", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
