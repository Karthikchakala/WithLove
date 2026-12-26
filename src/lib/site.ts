import "server-only";
import { headers } from "next/headers";

/** The public address of this site, for links and for returning from Google. */
export async function siteUrl(): Promise<string> {
  const fixed = process.env.SITE_URL?.trim();
  if (fixed) return fixed.replace(/\/$/, "");
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}
