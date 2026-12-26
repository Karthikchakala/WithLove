"use client";

import { useEffect, useRef, useState } from "react";
import type { Track } from "./schema";

export function SongPicker({ value, onChange }: { value: Track | null; onChange: (track: Track | null) => void }) {
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<Track[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const query = term.trim();
    if (query.length < 2) return setFound(null);
    const abort = new AbortController();
    // Waits for a pause in typing; Apple limits how often we may search.
    const timer = setTimeout(async () => {
      try {
        const reply = await fetch(`/admin/api/songs?q=${encodeURIComponent(query)}`, { signal: abort.signal });
        if (!reply.ok) throw new Error();
        setFound(await reply.json());
        setFailed(false);
      } catch {
        if (!abort.signal.aborted) setFailed(true);
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [term]);

  const toggle = (song: Track) => {
    const player = audio.current!;
    if (playing === song.id) return player.pause();
    player.src = song.preview;
    void player.play().then(() => setPlaying(song.id), () => setPlaying(null));
  };

  const row = (song: Track, action: React.ReactNode) => (
    <div className="flex items-center gap-3 p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={song.artwork} alt="" className="size-12 rounded-lg" />
      <div className="min-w-0 flex-1">
        <b className="block truncate">{song.title}</b>
        <span className="block truncate text-muted">{song.artist}</span>
      </div>
      <button type="button" className="min-h-11 px-2 font-semibold text-berry" onClick={() => toggle(song)} aria-label={`${playing === song.id ? "Stop" : "Play"} ${song.title}`}>
        {playing === song.id ? "Stop" : "Play"}
      </button>
      {action}
    </div>
  );

  return (
    <>
      <audio ref={audio} onPause={() => setPlaying(null)} />
      {value ? (
        <div className="panel">{row(value, <button type="button" className="min-h-11 px-2 text-muted hover:text-ink" onClick={() => onChange(null)}>Remove</button>)}</div>
      ) : (
        <>
          <input type="search" aria-label="Search for a song" className="input" placeholder="Search by song or artist" value={term} onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
          {failed && <p role="alert" className="mt-2 text-red-700">Song search isn't responding. Try again in a minute.</p>}
          {found?.length === 0 && <p className="mt-2 text-muted">No songs found for "{term.trim()}".</p>}
          {found && found.length > 0 && (
            <ul className="panel mt-2 divide-y divide-line">
              {found.map((song) => (
                <li key={song.id}>
                  {row(song, <button type="button" className="btn-quiet" onClick={() => { audio.current?.pause(); onChange(song); setTerm(""); }}>Use</button>)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
