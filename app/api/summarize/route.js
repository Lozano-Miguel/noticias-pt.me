import { NextResponse } from "next/server";

import { isRateLimited } from "../../../lib/ratelimit";
import { getOrCreateSummary } from "../../../lib/summarize";

export async function GET(request) {
  if (isRateLimited(request, { limit: 10, windowMs: 60 * 60 * 1000 })) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const summary = await getOrCreateSummary();

    return NextResponse.json({ summary });
  } catch (error) {
    console.error("GET /api/summarize failed:", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
