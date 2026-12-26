import { NextResponse, type NextRequest } from "next/server";
import { authClient, isOwner } from "@/lib/auth";
import { required } from "@/lib/config";
import { siteUrl } from "@/lib/site";

/** Google sends the browser back here after sign-in. */
export async function GET(request: NextRequest) {
  const site = await siteUrl();
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await authClient();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    if (isOwner(data.user, required("ADMIN_EMAIL"))) return NextResponse.redirect(`${site}/admin`);
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(`${site}/admin/login?blocked=1`);
}
