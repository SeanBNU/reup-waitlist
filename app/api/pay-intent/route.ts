import { count } from "drizzle-orm";
import { NextResponse } from "next/server";
import { PAY_SPOT_BASE } from "@/lib/constants";
import { getDb } from "@/lib/db";
import { events, payIntents } from "@/lib/schema";

export async function GET() {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { error: "Database not configured." },
      { status: 503 },
    );
  }

  const [row] = await db.select({ n: count() }).from(payIntents);
  const n = Number(row?.n ?? 0);
  return NextResponse.json({
    payIntentCount: n,
    displayedSpot: PAY_SPOT_BASE + n,
  });
}

export async function POST(request: Request) {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { error: "Database not configured." },
      { status: 503 },
    );
  }

  let body: { clientSessionId?: string };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  await db.insert(payIntents).values({
    clientSessionId: body.clientSessionId?.slice(0, 128) ?? null,
  });

  await db.insert(events).values({
    type: "pay_intent_click",
    meta: { clientSessionId: body.clientSessionId ?? null },
  });

  const [row] = await db.select({ n: count() }).from(payIntents);
  const n = Number(row?.n ?? 0);

  return NextResponse.json({
    ok: true,
    payIntentCount: n,
    displayedSpot: PAY_SPOT_BASE + n,
    /** Spot number this visitor “claimed” before the queue advanced. */
    claimedSpot: PAY_SPOT_BASE + n - 1,
  });
}
