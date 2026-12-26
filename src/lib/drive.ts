import "server-only";
import { z } from "zod";
import { required, setting } from "./config";

/** Full-size originals, in the owner's own Google Drive. This access covers only files the app itself added. */
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const FOLDER = "Occasions originals";
const FOLDER_TYPE = "application/vnd.google-apps.folder";

export const driveCanConnect = () => Boolean(setting("GOOGLE_DRIVE_CLIENT_ID") && setting("GOOGLE_DRIVE_CLIENT_SECRET"));
export const driveIsSetUp = () => driveCanConnect() && setting("GOOGLE_DRIVE_REFRESH_TOKEN") !== null;

const tokenReply = z.object({ access_token: z.string(), expires_in: z.number(), refresh_token: z.string().optional() });

async function requestToken(fields: Record<string, string>) {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({ client_id: required("GOOGLE_DRIVE_CLIENT_ID"), client_secret: required("GOOGLE_DRIVE_CLIENT_SECRET"), ...fields }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Google sign-in for Drive failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  return tokenReply.parse(await response.json());
}

export const exchangeCode = (code: string, redirect_uri: string) => requestToken({ grant_type: "authorization_code", code, redirect_uri });

let access: { token: string; until: number } | null = null;
async function accessToken(): Promise<string> {
  if (access && access.until > Date.now()) return access.token;
  const reply = await requestToken({ grant_type: "refresh_token", refresh_token: required("GOOGLE_DRIVE_REFRESH_TOKEN") });
  access = { token: reply.access_token, until: Date.now() + (reply.expires_in - 120) * 1000 };
  return access.token;
}

async function drive(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`https://www.googleapis.com${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${await accessToken()}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Google Drive ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response;
}

const json = { "Content-Type": "application/json; charset=UTF-8" };
const file = z.object({ id: z.string() });
let folder: Promise<string> | null = null;

/** Finds the folder the app made before, or makes it. */
export function originalsFolder(): Promise<string> {
  return (folder ??= (async () => {
    const q = new URLSearchParams({ q: `name = '${FOLDER}' and mimeType = '${FOLDER_TYPE}' and trashed = false`, fields: "files(id)", pageSize: "1" });
    const found = z.object({ files: z.array(file) }).parse(await (await drive(`/drive/v3/files?${q}`)).json()).files[0];
    if (found) return found.id;
    const made = await drive("/drive/v3/files?fields=id", { method: "POST", headers: json, body: JSON.stringify({ name: FOLDER, mimeType: FOLDER_TYPE }) });
    return file.parse(await made.json()).id;
  })().catch((error) => {
    folder = null;
    throw error;
  }));
}

/**
 * Opens a one-time upload address for one file. The browser sends the photo straight to Google,
 * because originals are too big to pass through this site's server.
 */
export async function startUpload(photo: { name: string; type: string; size: number }, origin: string): Promise<string> {
  const response = await drive("/upload/drive/v3/files?uploadType=resumable&fields=id", {
    method: "POST",
    // Google only accepts the upload from the page named here.
    headers: { ...json, Origin: origin, "X-Upload-Content-Type": photo.type, "X-Upload-Content-Length": String(photo.size) },
    body: JSON.stringify({ name: photo.name, mimeType: photo.type, parents: [await originalsFolder()] }),
  });
  const address = response.headers.get("location");
  if (!address) throw new Error("Google Drive didn't give an upload address");
  return address;
}

/** Makes sure the file is really there before it is written down. */
export async function originalExists(id: string): Promise<boolean> {
  return (await drive(`/drive/v3/files/${encodeURIComponent(id)}?fields=id`).catch(() => null)) !== null;
}
