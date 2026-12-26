import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isOwnerRequest } from "@/lib/auth";

/** The scene and blowing tests are for the owner only once the site is live. */
export default async function Layout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production" && !(await isOwnerRequest())) notFound();
  return children;
}
