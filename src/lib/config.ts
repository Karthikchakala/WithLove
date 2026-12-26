import "server-only";

/**
 * Local test mode: no accounts needed, no login, data kept in `.data/` on this computer.
 * It needs `next dev` AND no Supabase settings, so a deployed site can never fall into it.
 */
export const LOCAL_TEST_MODE =
  process.env.NODE_ENV === "development" && !process.env.SUPABASE_URL;

export function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing setting: ${name}. See .env.example.`);
  return value;
}

/** A setting that may be left empty, which turns its feature off. */
export const setting = (name: string): string | null => process.env[name]?.trim() || null;
