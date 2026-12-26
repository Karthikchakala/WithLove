import { z } from "zod";
import { mediaPath, setOriginal } from "@/features/events/data";
import { isOwnerRequest } from "@/lib/auth";
import { database } from "@/lib/db";
import { driveIsSetUp, originalExists, startUpload } from "@/lib/drive";
import { siteUrl } from "@/lib/site";

const start = z.strictObject({
  mediaId: z.uuid(),
  name: z.string().min(1).max(200),
  type: z.string().regex(/^image\/[\w.+-]+$/),
  size: z.number().int().positive().max(200 * 1024 * 1024),
});
const finish = z.strictObject({ mediaId: z.uuid(), fileId: z.string().regex(/^[\w-]{10,200}$/) });

async function read<T>(request: Request, shape: z.ZodType<T>): Promise<T | null> {
  if (!driveIsSetUp() || !(await isOwnerRequest())) return null;
  const parsed = shape.safeParse(await request.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}

/** Opens an upload address for one original. */
export async function POST(request: Request) {
  const photo = await read(request, start);
  if (!photo || !(await mediaPath(await database(), photo.mediaId))) return new Response(null, { status: 404 });
  try {
    return Response.json({ url: await startUpload(photo, new URL(await siteUrl()).origin) });
  } catch (error) {
    console.error(error);
    return new Response("Google Drive unavailable", { status: 502 });
  }
}

/** Remembers where the original went. */
export async function PATCH(request: Request) {
  const done = await read(request, finish);
  if (!done || !(await originalExists(done.fileId))) return new Response(null, { status: 404 });
  await setOriginal(await database(), done.mediaId, done.fileId);
  return new Response(null, { status: 204 });
}
