"use client";

import { useEffect } from "react";

/**
 * A page left open in a tab closes the next time someone looks at it. Anyone watching as
 * the time runs out gets to finish: the server has already stopped serving the link.
 */
export function CloseOnTime({ at }: { at: number }) {
  useEffect(() => {
    const check = () => {
      if (!document.hidden && Date.now() >= at) location.reload();
    };
    // Going back to the page can show the browser's saved copy, which never asks the server.
    const shown = (e: PageTransitionEvent) => e.persisted && check();
    document.addEventListener("visibilitychange", check);
    addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", check);
      removeEventListener("pageshow", shown);
    };
  }, [at]);
  return null;
}
