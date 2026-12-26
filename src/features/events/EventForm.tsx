"use client";

import { useState, useTransition } from "react";
import { saveEventAction } from "@/app/admin/actions";
import { Check, DateField, Field, FormMessage, NO_DATE, readDate } from "@/components/fields";
import { NEW_PERSON, type PersonDraft } from "@/features/people/PersonForm";
import type { FormErrors } from "@/lib/forms";
import { NEW_PAGE, PageFields, readPage } from "./PageFields";
import { PeoplePicker } from "./PeoplePicker";
import { isForOnePerson, kindInfo, type EventKind } from "./schema";
import type { TemplateChoice } from "@/templates/registry";

type Props = {
  kind: EventKind;
  people: { id: string; name: string; tier: number }[];
  startWith?: string;
  templates: TemplateChoice[];
};

const TITLE_EXAMPLE: Partial<Record<EventKind, string>> = {
  letter: "To my oldest friend", memory: "Goa, 2025", festival: "Diwali", other: "First day at the new job",
};
export const DATE_TEXT: Record<EventKind, { legend: string; hint?: string; year?: string }> = {
  birthday: { legend: "Date of birth", hint: "The year shows their age on the cake. Leave it out if you don't know it.", year: "Year (optional)" },
  letter: { legend: "When to send it (optional)", hint: "Leave empty to send it whenever you like" },
  memory: { legend: "When to send it (optional)", hint: "Leave empty to send it whenever you like" },
  festival: { legend: "Date this year" },
  anniversary: { legend: "The day it began", hint: "The year shows how long it's been. Leave it out if you don't know it.", year: "Year (optional)" },
  other: { legend: "Date" },
};

export function EventForm({ kind, people, startWith, templates }: Props) {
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
  const hasTitle = kind !== "birthday" && kind !== "anniversary";
  const dateOptional = kind === "letter" || kind === "memory";
  const dateText = DATE_TEXT[kind];

  const submit = () =>
    startSaving(async () => {
      const result = await saveEventAction({
        kind, personIds, newPerson,
        date: readDate(date, dateOptional),
        ...(hasTitle && { title }),
        ...(kind === "memory" && { happenedOn: readDate(happenedOn, true) }),
        ...(kind === "anniversary" && { partnerName }),
        ...(kind === "other" && { repeatsYearly: yearly }),
        ...readPage(page),
      });
      if (result) setErrors(result.errors);
    });

  return (
    <form className="space-y-7" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <PeoplePicker people={people} many={!isForOnePerson(kind)} selected={personIds} onSelect={setPersonIds} newPerson={newPerson} onNewPerson={setNewPerson} errors={errors} />
      {hasTitle && (
        <Field label={kind === "festival" ? "Festival" : "Title"} error={errors.title}>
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
      <PageFields kind={kind} value={page} onChange={setPage} onBusy={setUploading} errors={errors} templates={templates} />
      <FormMessage errors={errors} />
      <button className="btn-primary" disabled={saving || uploading}>
        {uploading ? "Waiting for photos…" : saving ? "Saving…" : `Save ${kindInfo(kind).one.toLowerCase()}`}
      </button>
    </form>
  );
}
