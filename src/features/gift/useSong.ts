"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Track } from "@/features/events/schema";

/**
 * Plays the song preview once the gift opens. Phones only allow sound that starts from a tap,
 * and blowing isn't one, so `unlock` plays it silently for a moment during the first tap.
 */
export function useSong(track: Track | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const wanted = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const url = track?.preview;

  useEffect(() => {
    if (!url) return;
    const player = new Audio();
    player.preload = "none";
    player.loop = true;
    player.src = url;
    const update = () => setPlaying(wanted.current && !player.paused);
    const fail = () => setBroken(true);
    // Music from a page nobody is looking at is just confusing.
    let resume = false;
    const look = () => {
      if (document.hidden) {
        resume = wanted.current && !player.paused;
        player.pause();
      } else if (resume) {
        resume = false;
        // If the browser refuses, the Play button is there.
        player.play().catch(() => {});
      }
    };
    player.addEventListener("play", update);
    player.addEventListener("pause", update);
    player.addEventListener("error", fail);
    document.addEventListener("visibilitychange", look);
    audio.current = player;
    return () => {
      document.removeEventListener("visibilitychange", look);
      player.removeEventListener("error", fail);
      player.pause();
      player.removeAttribute("src");
      audio.current = null;
    };
  }, [url]);

  /** Call from the first tap. */
  const unlock = useCallback(() => {
    const player = audio.current;
    if (!player) return;
    player.muted = true;
    player.play().then(
      () => {
        if (wanted.current) return;
        player.pause();
        player.currentTime = 0;
      },
      () => {},
    );
  }, []);

  const play = useCallback(() => {
    const player = audio.current;
    if (!player || document.hidden) return;
    wanted.current = true;
    player.muted = false;
    // If the browser still refuses, the Play button is there.
    player.play().then(() => setPlaying(!player.paused), () => setPlaying(false));
  }, []);

  const pause = useCallback(() => audio.current?.pause(), []);

  const reset = useCallback(() => {
    wanted.current = false;
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
  }, []);

  return { playing, broken, unlock, play, pause, reset };
}
