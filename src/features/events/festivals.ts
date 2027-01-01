/** Festivals the app knows by name. Anything else still works; it gets the gift box and "Happy …". */
export type Festival = {
  id: string;
  name: string;
  /** Finds it in a title the owner typed, such as "Deepavali 2027". */
  match: RegExp;
  greeting: string;
  telugu?: string;
  /** The blessing in its greeting card. */
  wish: string;
  templateId: string;
  /** Same day every year, as [month, day]. */
  fixed?: readonly [number, number];
  /** Festivals that follow the moon. Local calendars can differ by a day, so the form asks the owner to check. */
  dates?: readonly string[];
};

export const FESTIVALS: readonly Festival[] = [
  { id: "new-year", name: "New Year", match: /^(?!.*(ugadi|telugu|tamil)).*new\s*year/i, greeting: "Happy New Year", telugu: "నూతన సంవత్సర శుభాకాంక్షలు", wish: "May this year be kind to you, surprise you often, and give you more reasons to smile than you can count.", templateId: "midnight-fireworks", fixed: [1, 1] },
  { id: "sankranti", name: "Sankranti", match: /san?kranth?[iy]|pongal/i, greeting: "Happy Sankranti", telugu: "సంక్రాంతి శుభాకాంక్షలు", wish: "May your harvest be full, your kite fly highest, and every day taste as sweet as jaggery and sesame.", templateId: "kite-festival", dates: ["2027-01-15"] },
  { id: "ugadi", name: "Ugadi", match: /ugadh?i|yugadi|telugu new\s*year/i, greeting: "Happy Ugadi", telugu: "ఉగాది శుభాకాంక్షలు", wish: "May this new year bring you a little of every taste, and most of all the sweet ones.", templateId: "mango-doorway", dates: ["2027-04-07"] },
  { id: "dasara", name: "Dasara", match: /das+[ae]h?ra|dus+eh?ra|bath?ukamma|navrat/i, greeting: "Happy Dasara", telugu: "దసరా శుభాకాంక్షలు", wish: "May everything good in your life win, and may this season bring you courage, colour and joy.", templateId: "flower-tower", dates: ["2027-10-09"] },
  { id: "diwali", name: "Diwali", match: /diwali|deepav[ae]li|dipavali/i, greeting: "Happy Diwali", telugu: "దీపావళి శుభాకాంక్షలు", wish: "May your home be full of light, your heart be full of hope, and every dark corner find its lamp.", templateId: "festival-of-lights", dates: ["2027-10-29"] },
  { id: "holi", name: "Holi", match: /\bholi\b/i, greeting: "Happy Holi", wish: "May your days be as bright as these colours, and may the happiest ones never wash off.", templateId: "gift-box", dates: ["2027-03-22"] },
  { id: "rakhi", name: "Raksha Bandhan", match: /raksha|rakhi/i, greeting: "Happy Raksha Bandhan", wish: "May the thread between us stay strong, however far apart we are and however much we argue.", templateId: "gift-box", dates: ["2027-08-17"] },
  { id: "chavithi", name: "Vinayaka Chavithi", match: /vinayaka|ganesh/i, greeting: "Happy Vinayaka Chavithi", telugu: "వినాయక చవితి శుభాకాంక్షలు", wish: "May every obstacle move out of your way, and may every new beginning be a blessed one.", templateId: "mango-doorway", dates: ["2027-09-04"] },
  { id: "eid", name: "Eid", match: /\beid\b|ramzan|ramadan/i, greeting: "Eid Mubarak", wish: "May your home be filled with peace, your table with sweetness, and your heart with everything you prayed for.", templateId: "lantern-lake", dates: ["2027-03-10"] },
  { id: "christmas", name: "Christmas", match: /christmas|x-?mas/i, greeting: "Merry Christmas", wish: "May your day be warm and bright, with good food, silly jokes and everyone you love close by.", templateId: "gift-box", fixed: [12, 25] },
];

export const findFestival = (title: string) => FESTIVALS.find((f) => f.match.test(title));

/** The next date we know for it, counting today. */
export function nextFestivalDate(festival: Festival, today: string): string | null {
  if (festival.fixed) {
    const [month, day] = festival.fixed.map((n) => String(n).padStart(2, "0"));
    const year = Number(today.slice(0, 4));
    const thisYear = `${year}-${month}-${day}`;
    return thisYear >= today ? thisYear : `${year + 1}-${month}-${day}`;
  }
  return festival.dates?.find((date) => date >= today) ?? null;
}

/** Ideas for the "Others" form. */
export const OCCASIONS = ["Farewell", "Graduation", "New job", "Wedding", "Engagement", "Housewarming", "New baby", "Friendship Day", "Thank you", "Get well soon"] as const;
