import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { isOwnerRequest } from "@/lib/auth";
import { required } from "@/lib/config";
import { DRIVE_SCOPE, driveCanConnect } from "@/lib/drive";
import { siteUrl } from "@/lib/site";

/** Sends the owner to Google to allow storing originals. Used once, during setup. */
export async function GET() {
  if (!driveCanConnect() || !(await isOwnerRequest())) return new Response(null, { status: 404 });
  const site = await siteUrl();
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("drive-state", state, { httpOnly: true, sameSite: "lax", secure: site.startsWith("https"), maxAge: 600, path: "/admin/api/drive" });
  const query = new URLSearchParams({
    client_id: required("GOOGLE_DRIVE_CLIENT_ID"), redirect_uri: `${site}/admin/api/drive/callback`, response_type: "code",
    scope: DRIVE_SCOPE, access_type: "offline", prompt: "consent", state,
  });
  return new Response(null, { status: 302, headers: { Location: `https://accounts.google.com/o/oauth2/v2/auth?${query}`, "Cache-Control": "no-store" } });
}
