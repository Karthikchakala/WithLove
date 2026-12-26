import { z } from "zod";
import { mediaPath } from "@/features/events/data";
import { isOwnerRequest } from "@/lib/auth";
import { database } from "@/lib/db";
import { openPhoto } from "@/lib/photos";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const allowed = (await isOwnerRequest()) && z.uuid().safeParse(id).success;
  const path = allowed ? await mediaPath(await database(), id) : null;
  if (!path) return new Response(null, { status: 404 });
  const photo = await openPhoto(path);
  const cache = { "Cache-Control": "private, max-age=1800" };
  return "url" in photo
    ? new Response(null, { status: 302, headers: { ...cache, Location: photo.url } })
    : new Response(photo.bytes, { headers: { ...cache, "Content-Type": photo.type } });
}
