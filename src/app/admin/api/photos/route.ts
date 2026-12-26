import { addMedia } from "@/features/events/data";
import { isOwnerRequest } from "@/lib/auth";
import { database } from "@/lib/db";
import { MAX_PHOTO_BYTES, photoType, savePhoto } from "@/lib/photos";

/** Receives one photo, already shrunk by the browser. */
export async function POST(request: Request) {
  if (!(await isOwnerRequest())) return new Response(null, { status: 404 });
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) return new Response("Too large", { status: 413 });
  const query = new URL(request.url).searchParams;
  const [width, height] = [Number(query.get("w")), Number(query.get("h"))];
  const bytes = new Uint8Array(await request.arrayBuffer());
  const type = photoType(bytes);
  if (bytes.length > MAX_PHOTO_BYTES) return new Response("Too large", { status: 413 });
  if (!type || ![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 10_000)) {
    return new Response("Not a photo", { status: 400 });
  }
  const path = await savePhoto(bytes, type);
  return Response.json({ id: await addMedia(await database(), { path, width, height }) });
}
