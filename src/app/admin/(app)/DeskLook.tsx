"use client";

import { Inter } from "next/font/google";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Not preloaded, as most of the dashboard doesn't use it.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", preload: false });
const PAGES = ["/admin", "/admin/people", "/admin/setup"];

/** Marks the three pages that use the quieter look in desk.css. Every other page keeps the usual one. */
export function DeskLook({ children }: { children: ReactNode }) {
  const on = PAGES.includes(usePathname());
  return <div className={`contents ${inter.variable}`} data-desk={on}>{children}</div>;
}
