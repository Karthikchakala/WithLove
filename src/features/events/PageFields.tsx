"use client";

import { Check, Field, Group } from "@/components/fields";
import type { FormErrors } from "@/lib/forms";
import { PhotoPicker } from "./PhotoPicker";
import type { EventKind, Track } from "./schema";
import { SongPicker } from "./SongPicker";
import type { TemplateChoice } from "@/templates/registry";

export type PageDraft = {
  message: string;
  photoIds: string[];
  track: Track | null;
  templateId: string;
  from: string;
  qualities: string;
  remindBefore: boolean;
  remindOnDay: boolean;
  locked: boolean;
};
export const NEW_PAGE: PageDraft = {
  message: "", photoIds: [], track: null, templateId: "", from: "", qualities: "", remindBefore: true, remindOnDay: true, locked: true,
};

export const readPage = (d: PageDraft) => ({
  message: d.message,
  photoIds: d.photoIds,
  track: d.track,
  templateId: d.templateId,
  from: d.from,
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
};

/** What they get when no template is chosen. */
const NO_TEMPLATE: Partial<Record<EventKind, { label: string; hint: string }>> = {
  birthday: { label: "Just the cake", hint: "Just the cake. Choose a template to add a 3D surprise after the candles." },
  memory: { label: "Pile of prints", hint: "Photo prints to turn over and swipe through. Choose a template for a 3D scene instead." },
};
const BEST_MATCH = { label: "Best match", hint: "Picks the 3D scene made for the occasion." };

/** The part every category shares: words, photos, song and when to remind you. */
export function PageFields({ kind, value, onChange, onBusy, errors, templates }: Props) {
  const set = <K extends keyof PageDraft>(key: K, next: PageDraft[K]) => onChange((d) => ({ ...d, [key]: next }));
  const letter = kind === "letter";
  const template = templates.find((t) => t.id === value.templateId);
  const none = NO_TEMPLATE[kind] ?? BEST_MATCH;
  return (
    <>
      <Field label={letter ? "Your letter" : "Message (optional)"} hint={letter ? undefined : "You can write this later"} error={errors.message}>
        {(p) => <textarea {...p} className="input" rows={letter ? 12 : 5} value={value.message} onChange={(e) => set("message", e.target.value)} />}
      </Field>
      {kind === "birthday" && (
        <Field label="Words for them (optional)" hint={'Separate with commas. Shown one at a time after "for being so"'} error={errors.qualities ?? Object.entries(errors).find(([k]) => k.startsWith("qualities."))?.[1]}>
          {(p) => <input {...p} className="input" value={value.qualities} onChange={(e) => set("qualities", e.target.value)} placeholder="funny, brave, kind" />}
        </Field>
      )}
      <Field label="Signed as (optional)" hint="Your name as they'll see it" error={errors.from}>
        {(p) => <input {...p} className="input" value={value.from} onChange={(e) => set("from", e.target.value)} />}
      </Field>
      <Group legend={kind === "memory" ? "Photos" : "Photos (optional)"} error={errors.photoIds}>
        <PhotoPicker value={value.photoIds} onChange={(update) => onChange((d) => ({ ...d, photoIds: update(d.photoIds) }))} onBusy={onBusy} />
      </Group>
      <Group legend="Song (optional)" hint="Plays a 30-second preview" error={errors.track}>
        <SongPicker value={value.track} onChange={(track) => set("track", track)} />
      </Group>
      {templates.length > 0 && (
        <Field
          label="Template"
          hint={template ? `${template.concept} Best with ${template.photos[0]} to ${template.photos[1]} photos.` : none.hint}
          error={errors.templateId}
        >
          {(p) => (
            <select {...p} className="input" value={value.templateId} onChange={(e) => set("templateId", e.target.value)}>
              <option value="">{none.label}</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
        </Field>
      )}
      <Group legend="Reminders and timing">
        <Check label="Email me at 8 PM the day before" checked={value.remindBefore} onChange={(on) => set("remindBefore", on)} />
        <Check label="Email me at 8 AM on the day" checked={value.remindOnDay} onChange={(on) => set("remindOnDay", on)} />
        <Check label="Keep the page locked until the date" hint="If they open the link early, they see a countdown to midnight." checked={value.locked} onChange={(on) => set("locked", on)} />
      </Group>
    </>
  );
}
