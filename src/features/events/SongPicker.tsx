"use client";

import { useEffect, useRef, useState } from "react";
import type { Track } from "./schema";

type Props = {
  value: Track | null;
  onChange: (track: Track | null) => void;
  /** Plays when nothing is chosen, so there's no need to search. */
  standard?: Track;
};

export function SongPicker({ value, onChange, standard }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<Track[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [searching, setSearching] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const query = term.trim();
    setFailed(false);
    setSearching(query.length >= 2);
    if (query.length < 2) return setFound(null);
    const abort = new AbortController();
    // Waits for a pause in typing; Apple limits how often we may search.
    const timer = setTimeout(async () => {
      try {
        const reply = await fetch(`/admin/api/songs?q=${encodeURIComponent(query)}`, { signal: abort.signal });
        if (!reply.ok) throw new Error();
        setFound(await reply.json());
      } catch {
        if (!abort.signal.aborted) {
          setFound(null);
          setFailed(true);
        }
      }
      if (!abort.signal.aborted) setSearching(false);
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
      <button type="button" className="min-h-11 px-2 font-semibold text-rose" onClick={() => toggle(song)} aria-label={`${playing === song.id ? "Stop" : "Play"} ${song.title}`}>
        {playing === song.id ? "Stop" : "Play"}
      </button>
      {action}
    </div>
  );

  return (
    <>
      <audio ref={audio} onPause={() => setPlaying(null)} />
      {value ? (
        <div className="panel">{row(value, <button type="button" className="min-h-11 px-2 text-muted hover:text-ink" onClick={() => { audio.current?.pause(); onChange(null); }}>Remove</button>)}</div>
      ) : standard && !choosing ? (
        <div className="panel">{row(standard, <button type="button" className="min-h-11 px-2 text-muted hover:text-ink" onClick={() => { audio.current?.pause(); setChoosing(true); }}>Change</button>)}</div>
      ) : (
        <>
          <input type="search" aria-label="Search for a song" className="input" autoFocus={choosing} placeholder="Search by song or artist" value={term} onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
          {failed && <p role="alert" className="mt-2 text-danger">Song search isn't responding. Try again in a minute.</p>}
          <p role="status" className={searching && !found?.length ? "mt-2 text-muted" : "sr-only"}>{searching && "Searching…"}</p>
          {!searching && found?.length === 0 && <p className="mt-2 text-muted">No songs found for "{term.trim()}".</p>}
          {found && found.length > 0 && (
            <ul className={`panel mt-2 divide-y divide-line transition-opacity ${searching ? "opacity-60" : ""}`}>
              {found.map((song) => (
                <li key={song.id}>
                  {row(song, <button type="button" className="btn-quiet" onClick={() => { audio.current?.pause(); onChange(song); setTerm(""); setChoosing(false); }}>Use</button>)}
                </li>
              ))}
            </ul>
          )}
          {standard && <button type="button" className="btn-text mt-2" onClick={() => { audio.current?.pause(); setTerm(""); setChoosing(false); }}>Keep the birthday music</button>}
        </>
      )}
    </>
  );
}
