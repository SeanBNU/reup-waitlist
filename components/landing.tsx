"use client";

import { HowItWorks } from "@/components/how-it-works";
import { Modal } from "@/components/modal";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

const SESSION_ID_KEY = "reup_session_id";
const EXIT_FEEDBACK_KEY = "reup_exit_feedback_shown";

function getOrCreateSessionId() {
  if (typeof window === "undefined") return "";
  let id = sessionStorage.getItem(SESSION_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_ID_KEY, id);
  }
  return id;
}

async function postEvent(
  type: string,
  meta: Record<string, unknown> = {},
  email?: string,
) {
  try {
    await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, meta, email }),
    });
  } catch {
    /* non-blocking */
  }
}

export function Landing() {
  const searchParams = useSearchParams();
  const honeypotId = useId();
  const pageViewed = useRef(false);

  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [signupStatus, setSignupStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [signupMessage, setSignupMessage] = useState("");

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackSource, setFeedbackSource] = useState<
    "exit" | "post_signup" | "verified"
  >("exit");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);

  const [paySpot, setPaySpot] = useState<number | null>(null);
  const [payLoading, setPayLoading] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [claimedSpot, setClaimedSpot] = useState<number | null>(null);
  const [wouldPay, setWouldPay] = useState<"yes" | "no" | null>(null);

  const refreshPaySpot = useCallback(async () => {
    try {
      const r = await fetch("/api/pay-intent");
      if (!r.ok) return;
      const data = (await r.json()) as { displayedSpot: number };
      setPaySpot(data.displayedSpot);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (pageViewed.current) return;
    pageViewed.current = true;
    void postEvent("page_view", { path: "/" });
  }, []);

  useEffect(() => {
    void refreshPaySpot();
  }, [refreshPaySpot]);

  useEffect(() => {
    const v = searchParams.get("verified");
    if (v === "1") {
      setFeedbackSource("verified");
      setFeedbackOpen(true);
      window.history.replaceState({}, "", "/");
    }
  }, [searchParams]);

  useEffect(() => {
    const onLeave = (e: MouseEvent) => {
      if (e.clientY > 0) return;
      if (sessionStorage.getItem(EXIT_FEEDBACK_KEY)) return;
      sessionStorage.setItem(EXIT_FEEDBACK_KEY, "1");
      void postEvent("exit_intent_modal_open", {});
      setFeedbackSource("exit");
      setFeedbackOpen(true);
    };
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () =>
      document.documentElement.removeEventListener("mouseleave", onLeave);
  }, []);

  async function onSignup(e: React.FormEvent) {
    e.preventDefault();
    setSignupStatus("loading");
    setSignupMessage("");
    try {
      const r = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, company }),
      });
      const data = (await r.json()) as {
        ok?: boolean;
        error?: string;
        needsVerification?: boolean;
        alreadyListed?: boolean;
        verified?: boolean;
        resent?: boolean;
        accountActive?: boolean;
      };
      if (!r.ok) {
        setSignupStatus("error");
        setSignupMessage(data.error ?? "Something went wrong.");
        return;
      }
      setSignupStatus("success");

      if (data.alreadyListed && data.verified) {
        setSignupMessage(
          "An account with this email already exists — you’re all set.",
        );
        return;
      }

      if (data.alreadyListed && data.needsVerification) {
        setSignupMessage(
          data.resent
            ? "We sent another verification link — check your inbox."
            : "Check your inbox for the link to activate your account.",
        );
        return;
      }

      if (data.needsVerification) {
        setSignupMessage(
          "Check your inbox — click the link to activate your ReUp account.",
        );
        return;
      }

      setSignupMessage(
        "Your ReUp account is active. We’ll be in touch when pickup opens near you.",
      );
      setFeedbackSource("post_signup");
      setFeedbackOpen(true);
    } catch {
      setSignupStatus("error");
      setSignupMessage("Network error. Try again in a moment.");
    }
  }

  async function onFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackText.trim()) {
      setFeedbackOpen(false);
      return;
    }
    setFeedbackSending(true);
    await postEvent(
      "feedback",
      { source: feedbackSource, message: feedbackText.trim() },
      email || undefined,
    );
    setFeedbackSending(false);
    setFeedbackText("");
    setFeedbackOpen(false);
  }

  async function onPayClick() {
    setPayLoading(true);
    try {
      const sessionId = getOrCreateSessionId();
      const r = await fetch("/api/pay-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientSessionId: sessionId }),
      });
      const data = (await r.json()) as {
        claimedSpot?: number;
        error?: string;
      };
      if (!r.ok) {
        setPayLoading(false);
        return;
      }
      setClaimedSpot(data.claimedSpot ?? null);
      void postEvent("pay_modal_open", { claimedSpot: data.claimedSpot });
      setPayModalOpen(true);
      await refreshPaySpot();
    } finally {
      setPayLoading(false);
    }
  }

  async function onWouldPay(answer: "yes" | "no") {
    setWouldPay(answer);
    await postEvent("pay_would_you", {
      answer,
      claimedSpot,
    });
  }

  return (
    <div className="min-h-screen bg-[#f6f3ec] font-body text-stone-800">
      <header className="border-b border-stone-200/80 bg-[#fffdf8]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5 sm:px-6">
          <span className="font-display text-2xl font-semibold tracking-tight text-stone-900">
            ReUp
          </span>
          <span className="text-sm text-stone-500">Doorstep clothes pickup</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-14 px-4 py-12 sm:px-6 sm:py-16">
        <section className="space-y-6">
          <p className="inline-flex rounded-full bg-emerald-100/80 px-3 py-1 text-sm font-medium text-emerald-900">
            Exclusive waitlist
          </p>
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-stone-900 sm:text-5xl">
            Your closet, picked up from your porch.
          </h1>
          <div className="space-y-4 text-lg leading-relaxed text-stone-700">
            <p>
              I&apos;m starting a business that picks up your used clothes at
              your front door for{" "}
              <span className="font-semibold text-stone-900">$15</span>. If you
              contribute high-quality items, we&apos;ll{" "}
              <span className="font-semibold text-stone-900">
                pay you
              </span>{" "}
              for your clothes.
            </p>
            <p>
              Instead of throwing stuff in the trash, send us{" "}
              <span className="font-semibold text-stone-900">
                100% of what you no longer wear
              </span>
              — non-resellable items are upcycled into new clothing or ethically
              recycled into home insulation.
            </p>
            <p className="text-stone-600">
              If that sounds interesting, create a free account below.{" "}
              <span className="text-stone-800">Feedback welcome.</span>
            </p>
          </div>
        </section>

        <HowItWorks />

        <section
          id="waitlist"
          className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 className="font-display text-2xl font-semibold text-stone-900">
            Create your ReUp account
          </h2>
          <p className="mt-2 text-stone-600">
            One email per account — no password. You must verify your inbox to
            finish activation (stops most bots). Same email can&apos;t be used
            twice.
          </p>
          <form onSubmit={onSignup} className="mt-6 space-y-4">
            <div className="sr-only" aria-hidden>
              <label htmlFor={honeypotId}>Company</label>
              <input
                id={honeypotId}
                name="company"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-stone-700"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-stone-200 bg-[#fffdf8] px-4 py-3 text-stone-900 outline-none ring-emerald-600/30 placeholder:text-stone-400 focus:border-emerald-500 focus:ring-4"
              />
            </div>
            <button
              type="submit"
              disabled={signupStatus === "loading"}
              className="w-full rounded-full bg-emerald-700 px-6 py-3 font-semibold text-white shadow-md transition hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
            >
              {signupStatus === "loading" ? "Creating…" : "Create account"}
            </button>
            {signupStatus === "success" && (
              <p className="text-sm text-emerald-800">{signupMessage}</p>
            )}
            {signupStatus === "error" && (
              <p className="text-sm text-red-700">{signupMessage}</p>
            )}
          </form>

          <div className="mt-10 border-t border-stone-100 pt-8">
            <p className="text-sm font-medium text-stone-700">
              Want to signal you&apos;re{" "}
              <em className="not-italic text-stone-900">really</em> in?
            </p>
            <p className="mt-1 text-sm text-stone-500">
              This button does{" "}
              <span className="font-medium text-stone-700">not</span> charge
              your card. We measure clicks to learn if people would pay to move
              up.
            </p>
            <button
              type="button"
              onClick={onPayClick}
              disabled={payLoading || paySpot === null}
              className="mt-4 w-full rounded-full border-2 border-dashed border-stone-300 bg-stone-50 px-5 py-3 text-sm font-semibold text-stone-800 transition hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50 sm:w-auto"
            >
              {paySpot === null
                ? "Loading spot…"
                : payLoading
                  ? "One sec…"
                  : `Pay $5 to move up to spot #${paySpot}`}
            </button>
          </div>
        </section>

        <footer className="pb-8 text-center text-sm text-stone-500">
          ReUp · Built for a market test ·{" "}
          <a href="#waitlist" className="underline decoration-stone-300">
            Create account
          </a>
        </footer>
      </main>

      <Modal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        title={
          feedbackSource === "exit"
            ? "Before you go — quick thought?"
            : "What do you think?"
        }
        wide
      >
        <p className="text-stone-600">
          {feedbackSource === "exit"
            ? "You were about to leave. In one or two sentences: does this idea land for you? What would make it a hell yes?"
            : feedbackSource === "verified"
              ? "Your account is active. Any reactions to the idea — what’s exciting, what’s skeptical?"
              : "Thanks for joining. Honest reactions help more than politeness: what would make this a must-have?"}
        </p>
        <form onSubmit={onFeedbackSubmit} className="mt-4 space-y-3">
          <textarea
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            rows={4}
            placeholder="Type anything… or leave blank and close."
            className="w-full resize-y rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none ring-emerald-600/20 focus:border-emerald-500 focus:ring-4"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={feedbackSending}
              className="rounded-full bg-stone-900 px-5 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {feedbackSending ? "Sending…" : "Send feedback"}
            </button>
            <button
              type="button"
              onClick={() => setFeedbackOpen(false)}
              className="rounded-full px-5 py-2 text-sm text-stone-600 hover:bg-stone-100"
            >
              Skip
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={payModalOpen}
        onClose={() => {
          setPayModalOpen(false);
          setWouldPay(null);
        }}
        title="We’re not actually taking $5"
        wide
      >
        <div className="space-y-4 text-stone-600">
          <p>
            We&apos;re not really collecting money — we&apos;re trying to measure
            whether there&apos;s genuine enthusiasm for ReUp.{" "}
            <span className="font-medium text-stone-800">
              Would you truly put down $5 if you could?
            </span>{" "}
            That helps us decide what to build next.
          </p>
          {claimedSpot != null && (
            <p className="text-sm text-stone-500">
              You clicked when the “priority spot” label was{" "}
              <strong className="text-stone-700">#{claimedSpot}</strong> (it
              ticks up as more people tap — synthetic scarcity for learning, not
              a real queue position yet).
            </p>
          )}
          <div>
            <p className="mb-2 text-sm font-medium text-stone-700">
              Would you have paid $5 for real?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onWouldPay("yes")}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  wouldPay === "yes"
                    ? "bg-emerald-700 text-white"
                    : "bg-stone-100 text-stone-800 hover:bg-stone-200"
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => onWouldPay("no")}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  wouldPay === "no"
                    ? "bg-stone-800 text-white"
                    : "bg-stone-100 text-stone-800 hover:bg-stone-200"
                }`}
              >
                No
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPayModalOpen(false);
              setWouldPay(null);
            }}
            className="w-full rounded-full bg-stone-900 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
          >
            Got it
          </button>
        </div>
      </Modal>
    </div>
  );
}
