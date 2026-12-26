"use client";

import { useState, useTransition } from "react";
import { saveEventAction } from "@/app/admin/actions";
import { Check, DateField, Field, FormMessage, Group, NO_DATE, readDate } from "@/components/fields";
import { NEW_PERSON, type PersonDraft } from "@/features/people/PersonForm";
import { nextOccurrence } from "@/lib/dates";
import { useLeaveWarning } from "@/components/useLeaveWarning";
import type { FormErrors } from "@/lib/forms";
import { reach } from "@/lib/reach";
import { NEW_PAGE, PageFields, readPage, type Services } from "./PageFields";
import { FESTIVALS, findFestival, nextFestivalDate, OCCASIONS } from "./festivals";
import { PeoplePicker } from "./PeoplePicker";
import { isForOnePerson, kindInfo, type EventKind } from "./schema";
import type { TemplateChoice } from "@/templates/registry";

type Props = {
  kind: EventKind;
  people: { id: string; name: string; tier: number }[];
  startWith?: string;
  templates: TemplateChoice[];
  services: Services;
  today: string;
};

const TITLE_EXAMPLE: Partial<Record<EventKind, string>> = {
  letter: "To my oldest friend", memory: "Goa, 2025", festival: "Diwali", other: "First day at the new job",
};
export const DATE_TEXT: Record<EventKind, { legend: string; hint?: string; year?: string }> = {
  birthday: { legend: "Date of birth", hint: "The year shows their age on the cake. Leave it out if you don't know it.", year: "Year (optional)" },
  letter: { legend: "When to send it (optional)", hint: "Leave empty to send it whenever you like" },
  memory: { legend: "When to send it (optional)", hint: "Leave empty to send it whenever you like" },
  festival: { legend: "Date", hint: "Filled in when we know it. Festivals that follow the moon can differ by a day, so check your local calendar." },
  anniversary: { legend: "Wedding date", hint: "Their page comes round on this day every year. The year shows which anniversary it is; leave it out if you don't know it.", year: "Year (optional)" },
  other: { legend: "Date" },
};

export function EventForm({ kind, people, startWith, templates, services, today }: Props) {
  const [personIds, setPersonIds] = useState<string[]>(startWith ? [startWith] : []);
  const [newPerson, setNewPerson] = useState<PersonDraft | null>(people.length === 0 ? NEW_PERSON : null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(NO_DATE);
  const [happenedOn, setHappenedOn] = useState(NO_DATE);
  const [partnerName, setPartnerName] = useState("");
  const [yearly, setYearly] = useState(false);
  const [page, setPage] = useState(NEW_PAGE);
  const [errors, setErrors] = useState<FormErrors>({});
  const [uploading, setUploading] = useState(false);
  const [saving, startSaving] = useTransition();
  useLeaveWarning(!saving && (page !== NEW_PAGE || title !== ""));
  const hasTitle = kind !== "birthday" && kind !== "anniversary";
  const dateOptional = kind === "letter" || kind === "memory";
  const dateText = DATE_TEXT[kind];

  const submit = () =>
    startSaving(async () => {
      const reply = await reach(() => saveEventAction({
        kind, personIds, newPerson,
        date: readDate(date, dateOptional),
        ...(hasTitle && { title }),
        ...(kind === "memory" && { happenedOn: readDate(happenedOn, true) }),
        ...(kind === "anniversary" && { partnerName }),
        ...(kind === "other" && { repeatsYearly: yearly }),
        ...readPage(kind, page),
      }));
      if ("failed" in reply) setErrors({ form: reply.failed });
      else if (reply.value) setErrors(reply.value.errors);
    });

  return (
    <form className="space-y-7" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <PeoplePicker people={people} many={!isForOnePerson(kind)} selected={personIds} onSelect={setPersonIds} newPerson={newPerson} onNewPerson={setNewPerson} errors={errors} />
      {kind === "festival" && (
        <Ideas legend="Which festival?" names={FESTIVALS.map((f) => f.name)} chosen={findFestival(title)?.name} onChoose={(name) => {
          setTitle(name);
          const next = nextFestivalDate(findFestival(name)!, today)?.split("-").map((n) => String(Number(n)));
          setDate(next ? { year: next[0]!, month: next[1]!, day: next[2]! } : NO_DATE);
        }} />
      )}
      {kind === "other" && <Ideas legend="What's the occasion?" names={OCCASIONS} chosen={title} onChoose={setTitle} />}
      {hasTitle && (
        <Field label={kind === "festival" ? "Festival name" : "Title"} error={errors.title}>
          {(p) => <input {...p} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={TITLE_EXAMPLE[kind]} />}
        </Field>
      )}
      {kind === "anniversary" && (
        <Field label="Partner's name (optional)" error={errors.partnerName}>
          {(p) => <input {...p} className="input" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} />}
        </Field>
      )}
      {kind === "memory" && <DateField legend="When it happened (optional)" name="happenedOn" value={happenedOn} onChange={setHappenedOn} errors={errors} />}
      <DateField legend={dateText.legend} name="date" value={date} onChange={setDate} errors={errors} hint={dateText.hint} yearLabel={dateText.year} />
      {kind === "other" && <Check label="Repeats every year" checked={yearly} onChange={setYearly} />}
      <PageFields kind={kind} value={page} onChange={setPage} onBusy={setUploading} errors={errors} templates={templates} services={services}
        subject={{
          title: hasTitle ? title : null, partnerName, cardId: null, turning: yearsReached(kind, date, today),
          personId: newPerson || personIds.length > 1 ? null : (personIds[0] ?? null), newName: personIds.length === 0 ? (newPerson?.name ?? null) : null,
        }} />
      <FormMessage errors={errors} />
      <button className="btn-primary" disabled={saving || uploading}>
        {uploading ? "Waiting for photos…" : saving ? "Saving…" : `Save ${kindInfo(kind).one.toLowerCase()}`}
      </button>
    </form>
  );
}

/** The age or anniversary the next occurrence brings, if the form has enough to tell. */
function yearsReached(kind: EventKind, date: typeof NO_DATE, today: string): number | null {
  const [day, month, year] = [date.day, date.month, date.year].map(Number);
  if ((kind !== "birthday" && kind !== "anniversary") || !day || !month || !year || year < 1900) return null;
  const years = Number(nextOccurrence(month, day, today).slice(0, 4)) - year;
  return years >= 1 && years <= 150 ? years : null;
}

/** One tap fills in the title. Typing something else always works too. */
function Ideas({ legend, names, chosen, onChoose }: { legend: string; names: readonly string[]; chosen?: string; onChoose: (name: string) => void }) {
  return (
    <Group legend={legend} hint="Pick one, or type your own below">
      <div className="flex flex-wrap gap-2">
        {names.map((name) => (
          <button key={name} type="button" aria-pressed={name === chosen} onClick={() => onChoose(name)}
            className="min-h-11 rounded-full border border-line bg-surface px-4 font-semibold hover:border-rose aria-pressed:border-rose aria-pressed:bg-berry aria-pressed:text-white">
            {name}
          </button>
        ))}
      </div>
    </Group>
  );
}
