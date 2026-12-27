import type { Track } from "@/features/events/schema";

/** Plays on every birthday that has no song of its own. Made for this site and kept in `public/music`, so it can't disappear. */
export const BIRTHDAY_MUSIC: Track = {
  id: 0,
  title: "Happy Birthday",
  artist: "Bells and ukulele",
  artwork: "/music/happy-birthday.svg",
  preview: "/music/happy-birthday.mp3",
};
export const isBirthdayMusic = (track: Track) => track.id === BIRTHDAY_MUSIC.id;
