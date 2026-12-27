/**
 * Tries every outside service with the current settings. Used by the Setup page and by `npm run check-setup`,
 * so it uses no path aliases. Messages never include a secret.
 */
import { createClient } from "@supabase/supabase-js";
import { createTransport } from "nodemailer";
import pg from "pg";

export type CheckState = "working" | "off" | "problem";
export type Check = { id: string; name: string; use: string; settings: readonly string[]; state: CheckState; message: string };

type Env = Record<string, string | undefined>;
type Read = (name: string) => string;
type Service = {
  id: string;
  name: string;
  use: string;
  settings: readonly string[];
  /** Returns what to say when it works, or throws with what to fix. */
  run: (read: Read, env: Env) => Promise<string>;
};

const WAIT = 12_000;
const fail = (message: string): never => {
  throw new Problem(message);
};
class Problem extends Error {}

const get = (url: string, headers: Record<string, string> = {}) =>
  fetch(url, { headers, signal: AbortSignal.timeout(WAIT) }).catch(() => fail("Couldn't reach it. Check your internet connection, and the address if there is one."));

const SERVICES: readonly Service[] = [
  {
    id: "database", name: "Database", use: "Keeps people, events and messages", settings: ["DATABASE_URL"],
    async run(read) {
      const client = new pg.Client({ connectionString: read("DATABASE_URL"), ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(read("DATABASE_URL")) ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: WAIT, query_timeout: WAIT });
      client.on("error", () => {});
      try {
        await client.connect();
        const { rows } = await client.query("select to_regclass('public.friends') is not null as ready, exists (select 1 from information_schema.columns where table_name = 'friends' and column_name = 'person_no') as numbered, exists (select 1 from information_schema.columns where table_name = 'friends' and column_name = 'deleted_at') as undo");
        if (rows[0].ready && !rows[0].numbered) fail("Connected, but one update is missing. Run supabase/migrations/0003_unique_people.sql in Supabase's SQL editor.");
        if (rows[0].ready && !rows[0].undo) fail("Connected, but one update is missing. Run supabase/migrations/0004_undo_delete.sql in Supabase's SQL editor.");
        return rows[0].ready ? "Connected, and the tables are there." : fail("Connected, but the tables are missing. Run supabase/migrations/0001_init.sql in Supabase's SQL editor.");
      } catch (error) {
        if (error instanceof Problem) throw error;
        const code = (error as { code?: string }).code;
        return fail(
          code === "28P01" ? "The database password is wrong. Put your own password into DATABASE_URL."
          : code === "ENOTFOUND" || code === "ERR_INVALID_URL" ? "The address in DATABASE_URL isn't right. Copy it again from Supabase, under Connect. If your password has symbols such as @ or #, reset it to letters and numbers."
          : "Couldn't connect. Use the Transaction pooler address from Supabase, under Connect.",
        );
      } finally {
        await client.end().catch(() => {});
      }
    },
  },
  {
    id: "photos", name: "Photo storage", use: "Keeps photos private", settings: ["SUPABASE_URL", "SUPABASE_SECRET_KEY"],
    async run(read) {
      const storage = createClient(read("SUPABASE_URL"), read("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } }).storage;
      const { data, error } = await storage.getBucket("photos");
      if (error && /not found/i.test(error.message)) fail("The photos bucket is missing. Run supabase/migrations/0002_photo_bucket.sql in Supabase's SQL editor.");
      if (error || !data) return fail("Supabase refused the key. Check SUPABASE_URL and SUPABASE_SECRET_KEY.");
      return data.public ? fail("The photos bucket is public, so anyone could open your photos. Make it private in Supabase, under Storage.") : "Working, and private.";
    },
  },
  {
    id: "login", name: "Google sign-in", use: "Lets only you into the dashboard", settings: ["ADMIN_EMAIL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"],
    async run(read) {
      const response = await get(`${read("SUPABASE_URL").replace(/\/$/, "")}/auth/v1/settings`, { apikey: read("SUPABASE_PUBLISHABLE_KEY") });
      if (!response.ok) fail("Supabase refused the key. Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
      const { external } = (await response.json()) as { external?: { google?: boolean; email?: boolean } };
      if (!external?.google) fail("Google sign-in is off. Turn it on in Supabase, under Authentication, then Sign In / Providers.");
      if (external?.email) fail("Email sign-in is still on. Turn it off in Supabase, under Authentication, then Sign In / Providers, so Google is the only way in.");
      return "Google sign-in is on, and email sign-in is off.";
    },
  },
  {
    id: "gmail", name: "Reminder emails", use: "Emails you, and only you", settings: ["ADMIN_EMAIL", "GMAIL_APP_PASSWORD"],
    async run(read, env) {
      const gmail = createTransport({
        host: "smtp.gmail.com", port: 465, secure: true, connectionTimeout: WAIT, greetingTimeout: WAIT,
        auth: { user: env.GMAIL_USER?.trim() || read("ADMIN_EMAIL"), pass: read("GMAIL_APP_PASSWORD").replace(/\s/g, "") },
      });
      try {
        await gmail.verify();
        return "Gmail accepted the app password.";
      } catch (error) {
        return fail(
          (error as { code?: string }).code === "EAUTH"
            ? "Gmail refused the password. It must be a 16-letter app password from the same Google account, not your normal password."
            : "Couldn't reach Gmail. Check your internet connection; some networks block sending email.",
        );
      } finally {
        gmail.close();
      }
    },
  },
  {
    id: "schedule", name: "Reminder schedule", use: "Runs at 8 AM and 8 PM once the site is live on Vercel", settings: ["CRON_SECRET", "SITE_URL"],
    async run(read) {
      if (!/^[A-Za-z0-9_-]{16,}$/.test(read("CRON_SECRET"))) fail("CRON_SECRET needs at least 16 letters and numbers, with no spaces.");
      if (!/^https:\/\/[^/]+\/?$/.test(read("SITE_URL"))) fail("SITE_URL should be just the live address, such as https://example.vercel.app.");
      return "Filled in correctly. It starts after you deploy to Vercel.";
    },
  },
  {
    id: "gemini", name: "Writing help", use: "Suggests messages you can edit", settings: ["GEMINI_API_KEY"],
    async run(read, env) {
      const model = env.GEMINI_MODEL?.trim() || "gemini-helium";
      const response = await get(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`, { "x-goog-api-key": read("GEMINI_API_KEY") });
      if (response.status === 404) fail(`There is no Gemini model called ${model}. Clear GEMINI_MODEL to use the default.`);
      if (!response.ok) fail("Gemini refused the key. Copy it again from Google AI Studio.");
      return `Ready, using ${model}.`;
    },
  },
  {
    id: "drive", name: "Original photos", use: "Keeps full-size copies in your Google Drive", settings: ["GOOGLE_DRIVE_CLIENT_ID", "GOOGLE_DRIVE_CLIENT_SECRET", "GOOGLE_DRIVE_REFRESH_TOKEN"],
    async run(read) {
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", signal: AbortSignal.timeout(WAIT),
        body: new URLSearchParams({
          grant_type: "refresh_token", client_id: read("GOOGLE_DRIVE_CLIENT_ID"), client_secret: read("GOOGLE_DRIVE_CLIENT_SECRET"), refresh_token: read("GOOGLE_DRIVE_REFRESH_TOKEN"),
        }),
      }).catch(() => fail("Couldn't reach Google."));
      if (response.ok) return "Connected to your Drive.";
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      return fail(
        error === "invalid_grant" ? "The Drive permission has expired. Set the Google app to In production, then connect Drive again."
        : "Google refused the client ID or client secret.",
      );
    },
  },
];

export async function checkSetup(env: Env): Promise<Check[]> {
  return Promise.all(
    SERVICES.map(async ({ run, ...service }): Promise<Check> => {
      const missing = service.settings.filter((name) => !env[name]?.trim());
      if (missing.length > 0) {
        return { ...service, state: "off", message: `Not set up yet. Add ${missing.join(", ")}.` };
      }
      try {
        return { ...service, state: "working", message: await run((name) => env[name]!.trim(), env) };
      } catch (error) {
        return { ...service, state: "problem", message: error instanceof Problem ? error.message : "Something unexpected went wrong. Try again." };
      }
    }),
  );
}
