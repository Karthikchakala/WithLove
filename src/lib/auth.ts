import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { LOCAL_TEST_MODE, required } from "./config";

export async function authClient() {
  const jar = await cookies();
  return createServerClient(required("SUPABASE_URL"), required("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(changes) {
        try {
          for (const { name, value, options } of changes) jar.set(name, value, options);
        } catch {
          // Pages can't set cookies. The proxy has already refreshed them.
        }
      },
    },
  });
}

/** Only the configured address, only through Google, only once Google has confirmed it. */
export function isOwner(user: Pick<User, "email" | "email_confirmed_at" | "app_metadata"> | null, ownerEmail: string) {
  const owner = ownerEmail.trim().toLowerCase();
  const providers: unknown = user?.app_metadata?.providers;
  return (
    owner !== "" &&
    user?.email?.toLowerCase() === owner &&
    Boolean(user.email_confirmed_at) &&
    Array.isArray(providers) &&
    providers.length > 0 &&
    providers.every((provider) => provider === "google")
  );
}

/** Asks Supabase to verify the session. Shared within one request. */
const ownerIsSignedIn = cache(async () => {
  if (LOCAL_TEST_MODE) return true;
  const { data } = await (await authClient()).auth.getUser();
  return isOwner(data.user, required("ADMIN_EMAIL"));
});

/** First line of every admin page and action. */
export async function requireOwner() {
  if (!(await ownerIsSignedIn())) redirect("/admin/login");
}

/** The same check for API routes, which answer with 404 rather than a redirect. */
export const isOwnerRequest = ownerIsSignedIn;
