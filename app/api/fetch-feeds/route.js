import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { syncEditions } from "../../../lib/editions.js";
import { moveOldArticlesToArchive } from "../../../lib/headlineArchive.js";
import SOURCES from "../../../lib/sources.js";
import fetchAndSave from "../../../lib/fetchFeed.js";
import fetchAndSaveEco from "../../../lib/fetchEco.js";

export async function GET(request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const succeeded = [];
  const failed = [];

  try {
    const cleanupDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    // Move, don't delete: week-old headlines go to headline_archive so the
    // arquivo keeps them (see lib/headlineArchive.js).
    const moved = await moveOldArticlesToArchive(cleanupDate);

    console.log(`Cleanup done, moved=${moved}, cutoff:`, cleanupDate);
  } catch (error) {
    console.error("FAILED: archive old articles -", error.message);
  }

  const timingSlots = [];
  const sourceStats = [];
  const results = await Promise.allSettled(
    SOURCES.map(async (source, index) => {
      const start = Date.now();
      try {
        sourceStats[index] = await fetchAndSave(source);
      } finally {
        timingSlots[index] = {
          source: source.name,
          url: source.url,
          seconds: (Date.now() - start) / 1000,
        };
      }
    }),
  );

  const timing = [...timingSlots].sort((a, b) => b.seconds - a.seconds);

  results.forEach((result, index) => {
    const source = SOURCES[index];
    const seconds = timingSlots[index]?.seconds.toFixed(1);
    if (result.status === "fulfilled") {
      const stats = sourceStats[index] ?? { saved: 0, failed: 0 };
      console.log(
        `${source.name}: saved=${stats.saved} failed=${stats.failed} seconds=${seconds}`,
      );
      succeeded.push(source.name);
    } else {
      const reason =
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason);
      console.error(`${source.name}: FAILED - ${reason} seconds=${seconds}`);
      failed.push(source.name + " - " + reason);
    }
  });

  try {
    const start = Date.now();
    const stats = await fetchAndSaveEco();
    const seconds = ((Date.now() - start) / 1000).toFixed(1);
    console.log(
      `ECO Sapo: saved=${stats?.saved ?? 0} failed=${stats?.failed ?? 0} seconds=${seconds}`,
    );
    succeeded.push("ECO Sapo");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`ECO Sapo: FAILED - ${reason}`);
    failed.push("ECO Sapo - " + reason);
  }

  // Record each morning edition and compute a closed day's numbers once,
  // right after this run's ingestion (see lib/editions.js). Its own
  // try/catch: the arquivo must never break the feed ingestion.
  let editions;
  try {
    // Numbers are stored once, so only compute them from a run where at
    // least half the *outlets* answered (a flaky network otherwise freezes a
    // day with most headlines missing). Outlets, not feeds: Notícias ao
    // Minuto alone has 10 of the feeds. Not "no failures" either: one outlet
    // can fail every run (Renascença's 8 feeds returned 403 in testing) and
    // that alone must not block the numbers forever.
    const answered = new Set(succeeded);
    const silent = new Set(failed.map((entry) => entry.split(" - ")[0]).filter((name) => !answered.has(name)));
    editions = await syncEditions({ computeNumbers: answered.size >= silent.size });
    console.log(`Editions: created=${editions.created} computed=${editions.computed}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`FAILED: editions - ${reason}`);
    editions = { error: reason };
  }

  revalidatePath("/", "layout");

  return NextResponse.json({ succeeded, failed, timing, editions });
}
