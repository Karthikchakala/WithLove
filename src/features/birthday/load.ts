import "server-only";
import { database } from "@/lib/supabase";
import { toBirthdayCard, type BirthdayCard, type BirthdayCardRow } from "./card";

/** Finds a finished birthday card by its private token, with the date of birth from the friend's birthday event. */
export async function loadBirthdayCard(token: string): Promise<BirthdayCard | null> {
  if (!/^[\w-]{22,64}$/.test(token)) return null;
  const { data, error } = await database()
    .from("cards")
    .select(
      `year, content,
       friend:friends!cards_friend_id_fkey (name, nickname),
       event:events!cards_event_id_event_kind_fkey (month, day, year)`,
    )
    .eq("token", token)
    .eq("event_kind", "birthday")
    .in("status", ["ready", "forwarded"])
    .is("revoked_at", null)
    .maybeSingle<BirthdayCardRow>();
  if (error) throw new Error(`Could not load card: ${error.message}`);
  return data && toBirthdayCard(data);
}
