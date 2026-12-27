import type { Track } from "@/features/events/schema";
import { isBirthdayMusic } from "@/features/birthday/music";
import { SongPlayer } from "@/features/gift/SongPlayer";
import type { useSong } from "@/features/gift/useSong";
import styles from "./song.module.css";

/** A record player. Tapping the record starts and stops their song. */
export function SongDeck({ track, song }: { track: Track; song: ReturnType<typeof useSong> }) {
  const standard = isBirthdayMusic(track);
  return (
    <div className={styles.step}>
      <button className={styles.deck} data-playing={song.playing} onClick={song.playing ? song.pause : song.play} disabled={song.broken} aria-label={song.playing ? "Pause the song" : "Play the song"}>
        <span className={styles.record}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={track.artwork} alt="" />
        </span>
        <svg viewBox="0 0 320 240" aria-hidden>
          <defs><linearGradient id="sd-metal" x2="1"><stop stopColor="#b9aec4" /><stop offset=".45" stopColor="#fff" /><stop offset="1" stopColor="#9d91ab" /></linearGradient><radialGradient id="sd-gold" cx=".35" cy=".3"><stop stopColor="#fff1c4" /><stop offset="1" stopColor="#cd9a3a" /></radialGradient></defs>
          <circle cx="276" cy="58" r="22" fill="#fff" opacity=".6" /><circle cx="276" cy="58" r="17" fill="url(#sd-gold)" />
          <g className={styles.arm}><rect x="267" y="16" width="18" height="24" rx="5" fill="#4b2d5c" /><path d="M276 34v52q0 30 4 58l-10 46" fill="none" stroke="url(#sd-metal)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><path d="M262 184l16 5-7 24-16-5z" fill="#c2184a" /><circle cx="276" cy="58" r="7" fill="#4b2d5c" /></g>
          <circle cx="26" cy="214" r="10" fill="#fff" /><circle cx="26" cy="214" r="6" fill="#f08cab" /><path d="M28 30C22 26 20 22 20 19.500a4.200 4.200 0 0 1 8-2 4.200 4.200 0 0 1 8 2C36 22 34 26 28 30z" fill="#f08cab" />
        </svg>
      </button>
      <section className={styles.card}>
        <p className={styles.over}>{song.broken ? (standard ? "The music didn't load" : "Tap its name to hear it") : song.playing ? "Now playing" : "Press play"}</p>
        <h2>{standard ? "A tune for your day" : "Our song"}</h2>
        <SongPlayer track={track} song={song} />
      </section>
    </div>
  );
}
