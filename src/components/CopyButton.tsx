"use client";

import { useState } from "react";

export function CopyButton({ text, label, short = false, className }: { text: string; label: string; short?: boolean; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className={className ?? "min-h-11 rounded-full px-3 font-semibold text-berry hover:bg-berry/10"}
      aria-label={short ? label : undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch {
          setState("failed");
        }
        setTimeout(() => setState("idle"), 2000);
      }}
    >
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : short ? "Copy" : label}</span>
    </button>
  );
}
