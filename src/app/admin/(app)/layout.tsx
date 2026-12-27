import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireOwner } from "@/lib/auth";
import { LOCAL_TEST_MODE } from "@/lib/config";
import { signOutAction } from "../actions";
import "../admin.css";
import "../desk.css";
import { LogoMark, Wordmark } from "@/components/Brand";
import { ThemeButton } from "@/components/ThemeButton";
import { NavLink } from "./NavLink";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = { title: { default: "Dashboard | WithLove", template: "%s | WithLove" } };

export default async function Layout({ children }: { children: ReactNode }) {
  await requireOwner();
  return (
    <div className={`contents ${inter.variable}`} data-desk>
      {LOCAL_TEST_MODE && (
        <p className="test-banner bg-[#34203f] px-4 py-2 text-center text-white">Local test mode. Data stays on this computer.</p>
      )}
      <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
        <nav className="mx-auto flex max-w-5xl items-center gap-0.5 px-3 py-2 sm:gap-1 sm:px-6">
          <Link href="/admin" aria-label="WithLove" className="mr-1 flex min-h-11 shrink-0 items-center gap-2 md:mr-4">
            <LogoMark size={36} />
            <Wordmark className="hidden font-title text-xl md:inline" />
          </Link>
          {/* On a phone the logo is the way home, which leaves room for the rest. */}
          <span className="hidden sm:inline"><NavLink href="/admin" exact>Home</NavLink></span>
          <NavLink href="/admin/people">People</NavLink>
          <NavLink href="/admin/setup">Setup</NavLink>
          <ThemeButton className="ml-auto" />
          <Link href="/admin/people/new" aria-label="Add person" className="btn-primary shrink-0 size-11 px-0 sm:w-auto sm:px-5">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
            <span className="hidden sm:inline">Add person</span>
          </Link>
        </nav>
      </header>
      <main className="page-body mx-auto min-h-[calc(100svh-9rem)] max-w-5xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10">{children}</main>
      <footer className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-4 border-t border-line px-4 py-2 text-muted sm:px-6">
        <span>Only you can see this dashboard.</span>
        {!LOCAL_TEST_MODE && (
          <form action={signOutAction}>
            <button className="min-h-11 font-semibold hover:text-ink hover:underline">Sign out</button>
          </form>
        )}
      </footer>
    </div>
  );
}
