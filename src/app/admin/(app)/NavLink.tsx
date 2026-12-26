"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, exact = false, children }: { href: string; exact?: boolean; children: ReactNode }) {
  const path = usePathname();
  const active = exact ? path === href : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="inline-flex min-h-11 items-center rounded-full px-3 sm:px-4 font-semibold text-muted transition-colors hover:text-ink aria-[current=page]:bg-berry/10 aria-[current=page]:text-berry-deep"
    >
      {children}
    </Link>
  );
}
