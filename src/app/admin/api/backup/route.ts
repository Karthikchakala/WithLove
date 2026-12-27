import { makeBackup } from "@/features/setup/backup";
import { isOwnerRequest } from "@/lib/auth";
import { today } from "@/lib/dates";
import { database } from "@/lib/db";

/** Everything saved, for the owner to keep. */
export async function GET() {
  if (!(await isOwnerRequest())) return new Response(null, { status: 404 });
  return new Response(JSON.stringify(await makeBackup(await database()), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="withlove-backup-${today()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
