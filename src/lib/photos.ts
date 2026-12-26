import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { LOCAL_TEST_MODE, required } from "./config";

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const LOCAL_FOLDER = ".data/photos";

const bucket = () =>
  createClient(required("SUPABASE_URL"), required("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("photos");

/** Trusts the file's own first bytes, not the name or type the browser claims. */
export function photoType(bytes: Uint8Array): "webp" | "jpeg" | null {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  return null;
}

export async function savePhoto(bytes: Uint8Array, type: "webp" | "jpeg"): Promise<string> {
  const path = `${randomUUID()}.${type}`;
  if (LOCAL_TEST_MODE) {
    await mkdir(LOCAL_FOLDER, { recursive: true });
    await writeFile(join(LOCAL_FOLDER, path), bytes);
  } else {
    const { error } = await bucket().upload(path, bytes, { contentType: `image/${type}` });
    if (error) throw new Error(`Photo upload failed: ${error.message}`);
  }
  return path;
}

export async function deletePhotos(paths: string[]): Promise<void> {
  if (LOCAL_TEST_MODE) {
    await Promise.all(paths.map((path) => rm(join(LOCAL_FOLDER, path), { force: true })));
    return;
  }
  const { error } = await bucket().remove(paths);
  if (error) throw new Error(`Photo removal failed: ${error.message}`);
}

/** A temporary link, or the file itself in local test mode. */
export async function openPhoto(path: string, seconds = 60 * 60): Promise<{ url: string } | { bytes: Uint8Array<ArrayBuffer>; type: string }> {
  if (LOCAL_TEST_MODE) {
    return { bytes: new Uint8Array(await readFile(join(LOCAL_FOLDER, path))), type: `image/${path.split(".").pop()}` };
  }
  const { data, error } = await bucket().createSignedUrl(path, seconds);
  if (error) throw new Error(`Photo link failed: ${error.message}`);
  return { url: data.signedUrl };
}

/** Sends the photo, by way of a temporary link when it's in Supabase. Neither outlives the page it's on. */
export async function photoResponse(path: string, closesAt: number | null = null): Promise<Response> {
  const left = closesAt === null ? Infinity : Math.max(1, Math.floor((closesAt - Date.now()) / 1000));
  const photo = await openPhoto(path, Math.min(60 * 60, left));
  const cache = { "Cache-Control": `private, max-age=${Math.min(1800, left)}` };
  return "url" in photo
    ? new Response(null, { status: 302, headers: { ...cache, Location: photo.url } })
    : new Response(photo.bytes, { headers: { ...cache, "Content-Type": photo.type } });
}
