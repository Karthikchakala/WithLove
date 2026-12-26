import { z } from "zod";
import { mediaPath } from "@/features/events/data";
import { isOwnerRequest } from "@/lib/auth";
import { database } from "@/lib/db";
import { photoResponse } from "@/lib/photos";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const allowed = (await isOwnerRequest()) && z.uuid().safeParse(id).success;
  const path = allowed ? await mediaPath(await database(), id) : null;
  return path ? photoResponse(path) : new Response(null, { status: 404 });
}
