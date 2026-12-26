import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { isOwnerRequest } from "@/lib/auth";
import { driveCanConnect, exchangeCode } from "@/lib/drive";
import { siteUrl } from "@/lib/site";

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
     <body style="margin:0;padding:24px;background:#fdf8f3;color:#34203f;font:17px/1.5 system-ui,sans-serif"><main style="max-width:40rem;margin:6vh auto"><h1 style="font:400 32px/1.2 Georgia,serif">${title}</h1>${body}
     <p><a href="/admin/setup" style="color:#c2185b">Back to Setup</a></p></main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } },
  );

/** Google returns here. The key is shown once, for the owner to put in the settings file. */
export async function GET(request: NextRequest) {
  if (!driveCanConnect() || !(await isOwnerRequest())) return new Response(null, { status: 404 });
  const jar = await cookies();
  const expected = jar.get("drive-state")?.value;
  jar.delete({ name: "drive-state", path: "/admin/api/drive" });
  const query = request.nextUrl.searchParams;
  const code = query.get("code");
  if (!code || !expected || query.get("state") !== expected) {
    return page("Drive wasn't connected", "<p>Google didn't finish, or the page was open too long. Start again from Setup.</p>", 400);
  }
  try {
    const { refresh_token } = await exchangeCode(code, `${await siteUrl()}/admin/api/drive/callback`);
    if (!refresh_token || !/^[\w./-]+$/.test(refresh_token)) throw new Error("Google sent no refresh token");
    return page(
      "Drive is allowed",
      `<p>Add this line to <b>.env.local</b>, then restart the app. On Vercel, add it under Environment Variables. Treat it like a password.</p>
       <pre style="padding:16px;border-radius:12px;background:#fff;border:1px solid #eadcd8;white-space:pre-wrap;word-break:break-all;user-select:all">GOOGLE_DRIVE_REFRESH_TOKEN=${refresh_token}</pre>`,
    );
  } catch (error) {
    console.error(error);
    return page("Drive wasn't connected", "<p>Google refused the connection. Check the client ID, the client secret and the redirect address, then start again.</p>", 502);
  }
}
