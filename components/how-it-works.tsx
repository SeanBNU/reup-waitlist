"use client";

import { useState } from "react";

const STEPS = [
  {
    title: "Bag it",
    body: "Put everything you don’t wear in a bag. Nice stuff, meh stuff — all of it.",
    glyph: "🧺",
  },
  {
    title: "We pick up",
    body: "We grab it from your door for fifteen bucks. You don’t drive across town.",
    glyph: "🚐",
  },
  {
    title: "You / planet wins",
    body: "Great pieces can earn you money. The rest becomes new clothes or insulation — not trash.",
    glyph: "♻️",
  },
] as const;

export function HowItWorks() {
  const [i, setI] = useState(0);
  const step = STEPS[i];

  return (
    <section
      className="rounded-3xl border border-stone-200 bg-white/80 p-6 shadow-sm sm:p-8"
      aria-labelledby="how-heading"
    >
      <h2
        id="how-heading"
        className="font-display text-2xl font-semibold text-stone-900 sm:text-3xl"
      >
        How it works
        <span className="ml-2 text-base font-normal text-stone-500">
          (ridiculously simple)
        </span>
      </h2>
      <p className="mt-2 text-stone-600">
        Tap the big button. That’s the whole interaction.
      </p>

      <div className="mt-8 flex flex-col items-center gap-6">
        <div
          className="flex h-32 w-32 select-none items-center justify-center rounded-full bg-emerald-50 text-6xl ring-4 ring-emerald-100 transition-transform duration-300 hover:scale-105 active:scale-95"
          aria-hidden
        >
          {step.glyph}
        </div>
        <div className="text-center">
          <p className="font-display text-lg font-semibold text-emerald-900">
            {step.title}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-stone-600">{step.body}</p>
        </div>
        <button
          type="button"
          onClick={() => setI((v) => (v + 1) % STEPS.length)}
          className="rounded-full bg-stone-900 px-8 py-3 font-medium text-white shadow-md transition hover:bg-stone-800 active:scale-[0.98]"
        >
          {i < STEPS.length - 1 ? "Next →" : "Again from the top ↺"}
        </button>
        <div className="flex gap-2" role="tablist" aria-label="Step">
          {STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={idx === i}
              onClick={() => setI(idx)}
              className={`h-2.5 w-2.5 rounded-full transition ${
                idx === i ? "bg-emerald-600" : "bg-stone-300 hover:bg-stone-400"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
