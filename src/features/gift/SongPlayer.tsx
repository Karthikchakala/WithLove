import type { Track } from "@/features/events/schema";
import { isBirthdayMusic } from "@/features/birthday/music";
import styles from "./gift.module.css";
import type { useSong } from "./useSong";

export function SongPlayer({ track, song }: { track: Track; song: ReturnType<typeof useSong> }) {
  const name = <><b>{track.title}</b><span>{track.artist}</span></>;
  return (
    <div className={styles.song}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={track.artwork} alt="" width={48} height={48} />
      {isBirthdayMusic(track) ? <div>{name}</div> : <a href={`https://music.apple.com/in/song/${track.id}`} target="_blank" rel="noreferrer">{name}</a>}
      {!song.broken && (
        <button onClick={song.playing ? song.pause : song.play} aria-label={song.playing ? "Pause the song" : "Play the song"}>
          <svg viewBox="0 0 24 24" width={24} height={24} fill="currentColor" aria-hidden>
            <path d={song.playing ? "M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" : "M8 5l11 7-11 7z"} />
          </svg>
        </button>
      )}
    </div>
  );
}
