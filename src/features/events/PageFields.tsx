"use client";

import { Check, Field, Group } from "@/components/fields";
import { BIRTHDAY_MUSIC, FESTIVAL_MUSIC } from "@/features/gift/music";
import { WriteHelp, type DraftSubject } from "@/features/drafts/WriteHelp";
import type { FormErrors } from "@/lib/forms";
import { PhotoPicker } from "./PhotoPicker";
import type { EventKind, Track } from "./schema";
import { SongPicker } from "./SongPicker";
import { TemplatePicker } from "./TemplatePicker";
import type { TemplateChoice } from "@/templates/registry";

export type PageDraft = {
  message: string;
  photoIds: string[];
  track: Track | null;
  templateId: string;
  from: string;
  surprise: string;
  qualities: string;
  remindBefore: boolean;
  remindOnDay: boolean;
  locked: boolean;
};
export const NEW_PAGE: PageDraft = {
  message: "", photoIds: [], track: null, templateId: "", from: "", surprise: "", qualities: "", remindBefore: true, remindOnDay: true, locked: true,
};

export const readPage = (d: PageDraft) => ({
  message: d.message,
  photoIds: d.photoIds,
  track: d.track,
  templateId: d.templateId,
  from: d.from,
  surprise: d.surprise,
  qualities: d.qualities.split(",").map((w) => w.trim()).filter(Boolean),
  remindDaysBefore: [...(d.remindBefore ? [1] : []), ...(d.remindOnDay ? [0] : [])],
  lockedUntilDate: d.locked,
});

type Props = {
  kind: EventKind;
  value: PageDraft;
  onChange: (update: (draft: PageDraft) => PageDraft) => void;
  onBusy: (busy: boolean) => void;
  errors: FormErrors;
  templates: TemplateChoice[];
  /** Which optional services are set up. */
  services: Services;
  subject: Omit<DraftSubject, "kind">;
  /** Photos a birthday already gets from memories. */
  memoryPhotos?: string[];
};
export type Services = { ai: boolean; drive: boolean };

/** What they get when no template is chosen. */
const BEST_MATCH = { label: "Best match", hint: "Picks the 3D scene made for the occasion." };
const FESTIVAL_MATCH = { label: "Best match", hint: "The last surprise, after the card. Picks the 3D scene made for the festival." };

/** The part every category shares: words, photos, song and when to remind you. A memory is only its photos and words. */
export function PageFields({ kind, value, onChange, onBusy, errors, templates, services, subject, memoryPhotos = [] }: Props) {
  const set = <K extends keyof PageDraft>(key: K, next: PageDraft[K]) => onChange((d) => ({ ...d, [key]: next }));
  const letter = kind === "letter";
  const birthday = kind === "birthday";
  const festival = kind === "festival";
  const photos = <PhotoPicker value={value.photoIds} onChange={(update) => onChange((d) => ({ ...d, photoIds: update(d.photoIds) }))} onBusy={onBusy} keepOriginals={services.drive} />;
  if (kind === "memory") {
    return (
      <>
        <Group legend="Photos" error={errors.photoIds}>{photos}</Group>
        <Field label="What happened (optional)" hint="Only you can see these words" error={errors.message}>
          {(p) => <textarea {...p} className="input" rows={5} value={value.message} onChange={(e) => set("message", e.target.value)} />}
        </Field>
      </>
    );
  }
  return (
    <>
      <Field label={letter ? "Your letter" : birthday ? "Letter (optional)" : "Message (optional)"} hint={letter ? undefined : birthday ? "Slides out of the envelope. Leave it empty and a short birthday letter is written for you." : festival ? "Inside the greeting card. Leave it empty and a short wish for the festival is there instead. Their name isn't shown anywhere, so the same greeting suits everyone." : "You can write this later"} error={errors.message}>
        {(p) => <textarea {...p} className="input" rows={letter ? 12 : 5} value={value.message} onChange={(e) => set("message", e.target.value)} />}
      </Field>
      <div className="!mt-0"><WriteHelp subject={{ kind, ...subject }} ready={services.ai} onUse={(message) => set("message", message)} /></div>
      {kind === "birthday" && (
        <Field label="Words for them (optional)" hint={'Separate with commas. Shown one at a time after "for being so"'} error={errors.qualities ?? Object.entries(errors).find(([k]) => k.startsWith("qualities."))?.[1]}>
          {(p) => <input {...p} className="input" value={value.qualities} onChange={(e) => set("qualities", e.target.value)} placeholder="funny, brave, kind" />}
        </Field>
      )}
      <Field label="Signed as (optional)" hint={festival ? "Shown as \"by …\" on the first and last pages. Leave it empty for Karthik." : "Your name as they'll see it"} error={errors.from}>
        {(p) => <input {...p} className="input" value={value.from} onChange={(e) => set("from", e.target.value)} />}
      </Field>
      {festival && (
        <Field label="P.S. (optional)" hint="One more line under your message in the card." error={errors.surprise}>
          {(p) => <input {...p} className="input" maxLength={120} value={value.surprise} onChange={(e) => set("surprise", e.target.value)} placeholder="Coffee on me this weekend" />}
        </Field>
      )}
      <Group legend={birthday ? "Photos" : "Photos (optional)"} hint={birthday ? "Printed one by one in a photo booth. Photos from memories you've tagged them in are added by themselves. At least one is needed before you can share the link." : undefined} error={errors.photoIds}>
        {photos}
        {memoryPhotos.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-muted">{memoryPhotos.length === 1 ? "1 photo" : `${memoryPhotos.length} photos`} from memories will be there too:</p>
            <ul className="flex flex-wrap gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {memoryPhotos.map((id) => <li key={id}><img src={`/admin/api/photos/${id}`} alt="" loading="lazy" className="size-16 rounded-lg bg-paper object-cover" /></li>)}
            </ul>
          </div>
        )}
      </Group>
      <Group legend={birthday || festival ? "Music" : "Song (optional)"} hint={birthday ? "Happy birthday music plays by itself. If you pick a song instead, it's kept for their next birthdays too." : festival ? "Soft festival music plays by itself. You can pick a song instead." : "Plays a 30-second preview."} error={errors.track}>
        <SongPicker standard={birthday ? BIRTHDAY_MUSIC : festival ? FESTIVAL_MUSIC : undefined} value={value.track} onChange={(track) => set("track", track)} />
      </Group>
      {!birthday && templates.length > 0 && (
        <TemplatePicker templates={templates} none={festival ? FESTIVAL_MATCH : BEST_MATCH} value={value.templateId} onChange={(id) => set("templateId", id)} photos={value.photoIds.length} error={errors.templateId} />
      )}
      <Group legend="Reminders and timing">
        <Check label="Email me at 8 PM the day before" hint="Skipped if you've already forwarded the link." checked={value.remindBefore} onChange={(on) => set("remindBefore", on)} />
        <Check label="Email me at 8 AM on the day" checked={value.remindOnDay} onChange={(on) => set("remindOnDay", on)} />
        <Check label="Keep the page locked until the date" hint="If they open the link early, they see a countdown to midnight. Either way, it closes when the day ends. Without a date, it closes 24 hours after you mark it ready." checked={value.locked} onChange={(on) => set("locked", on)} />
      </Group>
    </>
  );
}
