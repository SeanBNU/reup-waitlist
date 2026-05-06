import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getAppUrl } from "@/lib/app-url";
import { getDb } from "@/lib/db";
import { events, signups } from "@/lib/schema";
import { randomBytes } from "crypto";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function hasResendConfig() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
}

function allowDevAutoVerify() {
  return process.env.ALLOW_DEV_AUTO_VERIFY === "true";
}

async function sendVerificationEmail(to: string, token: string) {
  const resendKey = process.env.RESEND_API_KEY!;
  const resendFrom = process.env.RESEND_FROM_EMAIL!;
  const resend = new Resend(resendKey);
  const base = getAppUrl();
  const link = `${base}/api/verify?token=${token}`;
  return resend.emails.send({
    from: resendFrom,
    to,
    subject: "Activate your ReUp account",
    html: `<p>Thanks for creating a ReUp account.</p><p><a href="${link}">Click here to verify your email</a> and activate your waitlist spot.</p><p>If you didn’t sign up, you can ignore this.</p>`,
  });
}

export async function POST(request: Request) {
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      {
        error:
          "Database not configured. Set DATABASE_PUBLIC_URL or DATABASE_URL (Postgres).",
      },
      { status: 503 },
    );
  }

  let body: { email?: string; company?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.company) {
    await db.insert(events).values({
      type: "signup_honeypot",
      meta: { hint: "bot_field_filled" },
    });
    return NextResponse.json({ ok: true });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }

  const resendReady = hasResendConfig();
  if (!resendReady && !allowDevAutoVerify()) {
    return NextResponse.json(
      {
        error:
          "Email verification isn’t configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to Vercel (or set ALLOW_DEV_AUTO_VERIFY=true locally only).",
      },
      { status: 503 },
    );
  }

  const existing = await db
    .select()
    .from(signups)
    .where(eq(signups.email, email))
    .limit(1);

  if (existing.length > 0) {
    const row = existing[0];
    if (row.verifiedAt) {
      await db.insert(events).values({
        type: "signup_duplicate",
        email,
        meta: { reason: "account_exists" },
      });
      return NextResponse.json({
        ok: true,
        alreadyListed: true,
        verified: true,
      });
    }

    if (resendReady) {
      const verifyToken = randomBytes(32).toString("hex");
      await db
        .update(signups)
        .set({ verifyToken })
        .where(eq(signups.id, row.id));

      const { error } = await sendVerificationEmail(email, verifyToken);
      if (error) {
        console.error("Resend error:", error);
        return NextResponse.json(
          { error: "Could not send verification email. Try again later." },
          { status: 502 },
        );
      }

      await db.insert(events).values({
        type: "verification_resent",
        email,
        meta: {},
      });

      return NextResponse.json({
        ok: true,
        needsVerification: true,
        alreadyListed: true,
        resent: true,
      });
    }

    await db.insert(events).values({
      type: "signup_duplicate",
      email,
      meta: { reason: "unverified_no_resend" },
    });
    return NextResponse.json({
      ok: true,
      alreadyListed: true,
      needsVerification: true,
    });
  }

  const verifyToken = randomBytes(32).toString("hex");

  if (resendReady) {
    await db.insert(signups).values({
      email,
      verifyToken,
      verifiedAt: null,
    });

    await db.insert(events).values({
      type: "account_created",
      email,
      meta: { awaitsVerification: true },
    });

    const { error } = await sendVerificationEmail(email, verifyToken);
    if (error) {
      console.error("Resend error:", error);
      return NextResponse.json(
        { error: "Could not send verification email. Try again later." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      needsVerification: true,
      alreadyListed: false,
      accountActive: false,
    });
  }

  await db.insert(signups).values({
    email,
    verifyToken: null,
    verifiedAt: new Date(),
  });

  await db.insert(events).values({
    type: "account_created",
    email,
    meta: {
      devAutoVerify: true,
      note: "ALLOW_DEV_AUTO_VERIFY without Resend — not for production",
    },
  });

  return NextResponse.json({
    ok: true,
    needsVerification: false,
    alreadyListed: false,
    accountActive: true,
  });
}
