/** Shared by the form and the server. */
export const TONES = [
  { id: "warm", label: "Warm", brief: "warm and sincere, without being sentimental" },
  { id: "funny", label: "Funny", brief: "playful and teasing, the way close friends joke, never mean" },
  { id: "short", label: "Short and simple", brief: "short and simple, two or three sentences" },
  { id: "deep", label: "From the heart", brief: "heartfelt and personal, saying what usually goes unsaid" },
] as const;
export type Tone = (typeof TONES)[number]["id"];

export const LANGUAGES = [
  { id: "English", label: "English" },
  { id: "Telugu", label: "Telugu" },
  { id: "Telugu written in English letters", label: "Telugu in English letters" },
  { id: "Hindi", label: "Hindi" },
  { id: "Hindi written in English letters", label: "Hindi in English letters" },
] as const;

export type Draft = { id: string | null; text: string };
