/** Shared by the form and the server. */
export const TONES = [
  { id: "warm", label: "Warm", brief: "warm and sincere, without being sentimental" },
  { id: "funny", label: "Funny", brief: "playful and teasing, the way close friends joke, never mean" },
  { id: "short", label: "Short and simple", brief: "short and simple, two or three sentences" },
  { id: "deep", label: "From the heart", brief: "heartfelt and personal, saying what usually goes unsaid" },
] as const;
export type Tone = (typeof TONES)[number]["id"];

/** `brief` names the alphabet too. With only "Telugu", Gemini often answers in English. */
export const LANGUAGES = [
  { id: "English", label: "English", brief: "English" },
  { id: "Telugu", label: "Telugu", brief: "Telugu, in Telugu script (తెలుగు లిపి)", letters: /\p{Script=Telugu}/u },
  { id: "Telugu written in English letters", label: "Telugu in English letters", brief: "spoken Telugu, spelled in English letters the way friends text each other" },
  { id: "Hindi", label: "Hindi", brief: "Hindi, in Devanagari script (देवनागरी लिपि)", letters: /\p{Script=Devanagari}/u },
  { id: "Hindi written in English letters", label: "Hindi in English letters", brief: "spoken Hindi, spelled in English letters the way friends text each other" },
] as const;

export type Draft = { id: string | null; text: string };
