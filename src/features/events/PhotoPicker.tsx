"use client";

import { useEffect, useRef, useState } from "react";
import { shrinkPhoto } from "./shrinkPhoto";

type Upload = { key: string; preview: string; state: "uploading" | "failed"; file: File };
const LIMIT = 30;

/** Photos are shrunk on this device first, which also strips the location saved inside them. */
export function PhotoPicker({ value, onChange, onBusy }: { value: string[]; onChange: (update: (ids: string[]) => string[]) => void; onBusy: (busy: boolean) => void }) {
  const [uploads, setUploads] = useState<Upload[]>([]);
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
        }
      }
    };
    await Promise.all([work(), work()]);
  };

  const tile = "relative aspect-square overflow-hidden rounded-xl border border-line bg-white";
  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {value.map((id, i) => (
          <li key={id} className={tile}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/admin/api/photos/${id}`} alt={`Photo ${i + 1}`} loading="lazy" className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-ink/75 text-white">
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
                  <span className="text-red-800">Failed</span>
                  <button type="button" className="text-berry underline" onClick={() => remove(u.key)}>Remove</button>
                </>
              )}
            </div>
          </li>
        ))}
        {value.length + uploads.length < LIMIT && (
          <li>
            <button type="button" className="grid aspect-square w-full place-content-center rounded-xl border-2 border-dashed border-line font-semibold text-berry hover:border-berry" onClick={() => input.current?.click()}>
              Add photos
            </button>
          </li>
        )}
      </ul>
      {notice && <p role="status" className="mt-2 text-muted">{notice}</p>}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = "";
        void add(files);
      }} />
    </>
  );
}
