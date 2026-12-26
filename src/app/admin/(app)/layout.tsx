import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireOwner } from "@/lib/auth";
import { LOCAL_TEST_MODE } from "@/lib/config";
import { signOutAction } from "../actions";
import "../admin.css";
import { NavLink } from "./NavLink";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Dashboard" } };

export default async function Layout({ children }: { children: ReactNode }) {
  await requireOwner();
  return (
    <>
      {LOCAL_TEST_MODE && (
        <p className="bg-ink px-4 py-2 text-center text-white">Local test mode: no login, and data stays on this computer.</p>
      )}
      <header className="border-b border-line bg-white">
        <nav className="mx-auto flex max-w-5xl items-center gap-1 px-4 py-2 sm:px-6">
          <NavLink href="/admin" exact>Home</NavLink>
          <NavLink href="/admin/people">People</NavLink>
          <Link href="/admin/people/new" className="btn-text ml-auto px-2">Add person</Link>
          {!LOCAL_TEST_MODE && (
            <form action={signOutAction}>
              <button className="min-h-11 px-2 text-muted hover:text-ink">Sign out</button>
            </form>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10">{children}</main>
    </>
  );
}
