import { publicPhotoPath } from "@/features/gift/load";
import { database } from "@/lib/db";
import { photoResponse } from "@/lib/photos";

/** Works only while the page itself is open, and only for that page's own photos. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const photo = await publicPhotoPath(await database(), token, id);
  return photo ? photoResponse(photo.path, photo.closesAt) : new Response(null, { status: 404 });
}
