"use client";

import { useEffect, useRef, useState } from "react";
import { keepOriginal } from "./keepOriginal";
import { shrinkPhoto } from "./shrinkPhoto";

type Upload = { key: string; preview: string; state: "uploading" | "failed"; file: File };
const LIMIT = 30;

/** Photos are shrunk on this device first, which also strips the location saved inside them. */
export function PhotoPicker({ value, onChange, onBusy, keepOriginals }: { value: string[]; keepOriginals: boolean; onChange: (update: (ids: string[]) => string[]) => void; onBusy: (busy: boolean) => void }) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [originals, setOriginals] = useState({ waiting: 0, failed: 0 });
  const [notice, setNotice] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const busy = uploads.some((u) => u.state === "uploading");
  useEffect(() => onBusy(busy), [busy, onBusy]);

  const remove = (key: string) =>
    setUploads((all) => {
      const gone = all.find((u) => u.key === key);
      if (gone) URL.revokeObjectURL(gone.preview);
      return all.filter((u) => u.key !== key);
    });

  const send = async ({ key, file }: Upload): Promise<string | null> => {
    try {
      const photo = await shrinkPhoto(file);
      const reply = await fetch(`/admin/api/photos?w=${photo.width}&h=${photo.height}`, { method: "POST", body: photo.blob });
      if (!reply.ok) throw new Error();
      const { id } = (await reply.json()) as { id: string };
      return id;
    } catch {
      setUploads((all) => all.map((u) => (u.key === key ? { ...u, state: "failed" } : u)));
      return null;
    }
  };

  const retry = async (upload: Upload) => {
    setUploads((all) => all.map((u) => (u.key === upload.key ? { ...u, state: "uploading" } : u)));
    const id = await send(upload);
    if (!id) return;
    onChange((ids) => [...ids, id]);
    remove(upload.key);
    if (keepOriginals) keep(id, upload.file);
  };

  /** In the background, one after another, so the page can be saved without waiting. */
  const queue = useRef(Promise.resolve());
  const keep = (mediaId: string, file: File) => {
    setOriginals((o) => ({ ...o, waiting: o.waiting + 1 }));
    queue.current = queue.current.then(async () => {
      const kept = await keepOriginal(mediaId, file);
      setOriginals((o) => ({ waiting: o.waiting - 1, failed: o.failed + (kept ? 0 : 1) }));
    });
  };

  const add = async (files: File[]) => {
    const room = LIMIT - value.length - uploads.length;
    setNotice(files.length > room ? `Only ${LIMIT} photos fit on one page, so some were left out.` : null);
    const added = files.slice(0, room).map((file): Upload => ({ key: crypto.randomUUID(), file, preview: URL.createObjectURL(file), state: "uploading" }));
    setUploads((all) => [...all, ...added]);
    // Two at a time: phones run out of memory shrinking many large photos at once.
    // Small photos finish first, so each one waits its turn to keep the order they were picked in.
    const results: (string | null)[] = [];
    let started = 0;
    let placed = 0;
    const work = async () => {
      while (started < added.length) {
        const index = started++;
        results[index] = await send(added[index]!);
        for (; placed < added.length && results[placed] !== undefined; placed++) {
          const id = results[placed];
          if (!id) continue;
          onChange((ids) => [...ids, id]);
          remove(added[placed]!.key);
          if (keepOriginals) keep(id, added[placed]!.file);
        }
      }
    };
    await Promise.all([work(), work()]);
  };

  /** Counts nested elements, as each one the photos pass over reports entering and leaving. */
  const [over, setOver] = useState(0);
  const full = value.length + uploads.length >= LIMIT;
  const carriesFiles = (e: React.DragEvent) => !full && e.dataTransfer.types.includes("Files");

  const tile = "relative aspect-square overflow-hidden rounded-xl border border-line bg-surface";
  return (
    <>
      <ul
        className="grid grid-cols-3 gap-2 sm:grid-cols-5"
        onDragEnter={(e) => { if (carriesFiles(e)) setOver((n) => n + 1); }}
        onDragLeave={(e) => { if (carriesFiles(e)) setOver((n) => Math.max(0, n - 1)); }}
        onDragOver={(e) => { if (carriesFiles(e)) e.preventDefault(); }}
        onDrop={(e) => {
          if (!carriesFiles(e)) return;
          e.preventDefault();
          setOver(0);
          void add([...e.dataTransfer.files].filter((file) => file.type.startsWith("image/")));
        }}
      >
        {value.map((id, i) => (
          <li key={id} className={`${tile} reveal`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/admin/api/photos/${id}`} alt={`Photo ${i + 1}`} loading="lazy" className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-[#34203f]/75 text-white">
              <button type="button" className="min-h-11 px-3 disabled:opacity-40" disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`}
                onClick={() => onChange((ids) => ids.map((x, n) => (n === i - 1 ? ids[i]! : n === i ? ids[i - 1]! : x)))}>←</button>
              <button type="button" className="min-h-11 px-3" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange((ids) => ids.filter((x) => x !== id))}>✕</button>
            </div>
          </li>
        ))}
        {uploads.map((u) => (
          <li key={u.key} className={tile}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u.preview} alt="" className="size-full object-cover opacity-40" />
            <div className="absolute inset-0 grid place-content-center gap-1 text-center font-semibold">
              {u.state === "uploading" ? "Uploading…" : (
                <>
                  <button type="button" className="min-h-10 px-2 text-rose underline" onClick={() => void retry(u)}>Try again</button>
                  <button type="button" className="min-h-10 px-2 text-danger underline" onClick={() => remove(u.key)}>Remove</button>
                </>
              )}
            </div>
          </li>
        ))}
        {!full && (
          <li>
            <button type="button" className={`grid aspect-square w-full place-content-center rounded-xl border-2 border-dashed font-semibold text-rose hover:border-rose ${over > 0 ? "border-rose bg-rose/10" : "border-line"}`} onClick={() => input.current?.click()}>
              {over > 0 ? "Drop here" : "Add photos"}
            </button>
          </li>
        )}
      </ul>
      {notice && <p role="status" className="mt-2 text-muted">{notice}</p>}
      {originals.waiting > 0 && <p role="status" className="mt-2 text-muted">Saving {originals.waiting} full-size {originals.waiting === 1 ? "photo" : "photos"} to your Google Drive. Keep this page open.</p>}
      {originals.failed > 0 && <p role="status" className="mt-2 text-muted">{originals.failed} full-size {originals.failed === 1 ? "photo" : "photos"} couldn't be saved to Google Drive. The page itself isn't affected.</p>}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = "";
        void add(files);
      }} />
    </>
  );
}
