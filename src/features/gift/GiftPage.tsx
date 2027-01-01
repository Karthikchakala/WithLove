import { BirthdayExperience } from "@/features/birthday/BirthdayExperience";
import { CelebrationExperience } from "@/features/celebration/CelebrationExperience";
import { FestivalExperience } from "@/features/festival/FestivalExperience";
import { LetterExperience } from "@/features/letter/LetterExperience";
import { MemoryExperience } from "@/features/memory/MemoryExperience";
import type { GiftCard } from "./load";

type Props = {
  card: GiftCard;
  /** Runs on the first tap. Left out of previews, so they don't count as opened. */
  onBegin?: () => Promise<void>;
};

/** The page for whichever category this is. */
export function GiftPage({ card, onBegin }: Props) {
  switch (card.kind) {
    case "birthday":
      return <BirthdayExperience card={card} onBegin={onBegin} />;
    case "letter":
      return <LetterExperience card={card} onBegin={onBegin} />;
    case "memory":
      return <MemoryExperience card={card} onBegin={onBegin} />;
    case "scene":
      return card.greeting ? <FestivalExperience card={card} greeting={card.greeting} onBegin={onBegin} /> : <CelebrationExperience card={card} onBegin={onBegin} />;
  }
}
