import type { Db } from "@/lib/db";
import { deletePhotos } from "@/lib/photos";

/**
 * Deletes photos no page uses any more, a day after they were added so none is lost mid-form.
 * Originals in Google Drive are never touched.
 */
export async function cleanUpPhotos(db: Db, remove: (paths: string[]) => Promise<void> = deletePhotos): Promise<number> {
  const unused = await db.query<{ id: string; path: string }>(
    `select id, storage_path as path from media m
     where created_at < now() - interval '1 day' and not exists (select 1 from card_media where media_id = m.id) limit 100`,
  );
  if (unused.length === 0) return 0;
  await remove(unused.map((m) => m.path));
  await db.query(
    `delete from media m where id in (select value::uuid from json_array_elements_text($1::json))
       and not exists (select 1 from card_media where media_id = m.id)`,
    [JSON.stringify(unused.map((m) => m.id))],
  );
  return unused.length;
}
