"use client";

import { switchTheme } from "@/lib/theme";

/** A moon in light mode, a sun in dark mode. The stylesheet picks which, so nothing flickers on load. */
export function ThemeButton({ className }: { className?: string }) {
  return (
    <button type="button" className={`theme-button ${className ?? ""}`} onClick={switchTheme} aria-label="Switch between light and dark" title="Switch between light and dark">
      <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path className="moon" d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" />
        <path className="sun" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" />
      </svg>
    </button>
  );
}
