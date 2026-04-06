import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { events, signups } from "@/lib/schema";

export async function GET(request: Request) {
  const db = getDb();
  if (!db) {
    return NextResponse.redirect(new URL("/?verify=error", request.url));
  }

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/?verify=invalid", request.url));
  }

  const rows = await db
    .select()
    .from(signups)
    .where(
      and(eq(signups.verifyToken, token), isNull(signups.verifiedAt)),
    )
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.redirect(new URL("/?verify=used", request.url));
  }

  await db
    .update(signups)
    .set({ verifiedAt: new Date(), verifyToken: null })
    .where(eq(signups.id, rows[0].id));

  await db.insert(events).values({
    type: "account_verified",
    email: rows[0].email,
    meta: {},
  });

  return NextResponse.redirect(new URL("/?verified=1", request.url));
}
