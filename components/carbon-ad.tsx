"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";

export function CarbonAd() {
  const adRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (adRef.current) {
      adRef.current.innerHTML = "";
      const script = document.createElement("script");
      script.id = "_carbonads_js";
      script.src =
        "//cdn.carbonads.com/carbon.js?serve=CWBDC2JU&placement=agent-skillsmd&format=cover";
      adRef.current.appendChild(script);
    }
  }, []);

  return (
    <div
      ref={adRef}
      className="print:hidden w-full flex items-center justify-center"
    />
  );
}

// For a column of its own. From 360px wide Carbon serves its landscape ad,
// about 275px tall with its credit line; any narrower and the same ad is over 500px tall.
// Keep the slot that wide and the reserved height holds.
export function CarbonAdSlot({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex min-h-69 w-full items-start justify-center sm:mx-auto sm:max-w-94",
        className
      )}
    >
      <CarbonAd />
    </div>
  );
}

export function CarbonAdInCard() {
  return (
    <Card className="relative flex h-full min-h-60 items-center justify-center overflow-hidden border border-border/40 bg-card/50 backdrop-blur-sm transition-all hover:border-border hover:bg-card hover:shadow-lg hover:shadow-primary/5">
      <CarbonAd />
    </Card>
  );
}
