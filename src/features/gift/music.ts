import type { Track } from "@/features/events/schema";

/**
 * Plays when a page has no song of its own. Made for this site and kept in `public/music`, so it can't disappear.
 * Ours have ids of 0 and below; Apple's are always above.
 */
export const BIRTHDAY_MUSIC: Track = {
  id: 0, title: "Happy Birthday", artist: "Bells and ukulele", artwork: "/music/happy-birthday.svg", preview: "/music/happy-birthday.mp3",
};
export const FESTIVAL_MUSIC: Track = {
  id: -1, title: "Soft festival tune", artist: "Flute and bells", artwork: "/music/soft-festival.svg", preview: "/music/soft-festival.mp3",
};
export const isOurMusic = (track: Track) => track.id <= 0;
