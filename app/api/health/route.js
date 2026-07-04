import { NextResponse } from "next/server";

import sql from "../../../lib/db";

export async function GET() {
  try {
    await sql`select 1`;
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("health check failed:", error);
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
