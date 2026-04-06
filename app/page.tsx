import { Landing } from "@/components/landing";
import { Suspense } from "react";

function LandingFallback() {
  return (
    <div className="min-h-screen bg-[#f6f3ec] flex items-center justify-center font-sans text-stone-500">
      Loading…
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LandingFallback />}>
      <Landing />
    </Suspense>
  );
}
