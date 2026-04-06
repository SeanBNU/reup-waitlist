import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { events } from "@/lib/schema";

const ALLOWED = new Set([
  "page_view",
  "feedback",
  "exit_intent_modal_open",
  "pay_modal_open",
  "pay_would_you",
]);

export async function POST(request: Request) {
  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  let body: {
    type?: string;
    email?: string;
    meta?: Record<string, unknown>;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const type = body.type;
  if (!type || !ALLOWED.has(type)) {
    return NextResponse.json({ error: "Unknown event type" }, { status: 400 });
  }

  await db.insert(events).values({
    type,
    email: body.email?.trim().toLowerCase() || null,
    meta: body.meta ?? {},
  });

  return NextResponse.json({ ok: true });
}
