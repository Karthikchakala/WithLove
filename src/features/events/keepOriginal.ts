/** Sends the untouched file straight from this browser to the owner's Google Drive. False if it didn't work. */
export async function keepOriginal(mediaId: string, file: File): Promise<boolean> {
  const send = (method: string, body: object) =>
    fetch("/admin/api/originals", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  try {
    const opened = await send("POST", { mediaId, name: file.name.slice(-200) || "photo", type: file.type || "image/jpeg", size: file.size });
    if (!opened.ok) return false;
    const { url } = (await opened.json()) as { url: string };
    const uploaded = await fetch(url, { method: "PUT", body: file });
    if (!uploaded.ok) return false;
    const { id } = (await uploaded.json()) as { id: string };
    return (await send("PATCH", { mediaId, fileId: id })).ok;
  } catch {
    return false;
  }
}
