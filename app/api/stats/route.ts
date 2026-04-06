import { count, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { events, payIntents, signups } from "@/lib/schema";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function GET(request: Request) {
  const secret = process.env.ADMIN_STATS_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "ADMIN_STATS_SECRET is not set." },
      { status: 503 },
    );
  }

  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return unauthorized();
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { error: "Database not configured." },
      { status: 503 },
    );
  }

  const [[signupRow], [verifiedRow], [payRow], eventBreakdown] =
    await Promise.all([
      db.select({ n: count() }).from(signups),
      db
        .select({ n: count() })
        .from(signups)
        .where(isNotNull(signups.verifiedAt)),
      db.select({ n: count() }).from(payIntents),
      db
        .select({
          type: events.type,
          n: count(),
        })
        .from(events)
        .groupBy(events.type),
    ]);

  return NextResponse.json({
    signupsTotal: Number(signupRow?.n ?? 0),
    signupsVerified: Number(verifiedRow?.n ?? 0),
    payIntentClicks: Number(payRow?.n ?? 0),
    eventsByType: Object.fromEntries(
      eventBreakdown.map((r) => [r.type, Number(r.n)]),
    ),
  });
}
