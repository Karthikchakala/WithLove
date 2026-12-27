"use client";

import { useEffect } from "react";

/** Asks before closing the page, or following a link away from it, while something is unsaved. */
export function useLeaveWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    // Links inside the dashboard don't close the page, so the browser never asks about them.
    const follow = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== location.origin) return;
      if (link.pathname === location.pathname && link.search === location.search) return;
      if (confirm("Leave without saving? What you changed here will be lost.")) return;
      event.preventDefault();
      event.stopPropagation();
    };
    addEventListener("beforeunload", warn);
    addEventListener("click", follow, true);
    return () => {
      removeEventListener("beforeunload", warn);
      removeEventListener("click", follow, true);
    };
  }, [unsaved]);
}
