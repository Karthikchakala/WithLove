import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Uses the secret key, which bypasses row-level security. Never import this from browser code. */
export function database() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
