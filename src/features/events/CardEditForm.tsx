"use client";

import { useState, useTransition } from "react";
import { updateCardAction } from "@/app/admin/actions";
import { DateField, Field, FormMessage, NO_DATE, readDate } from "@/components/fields";
import { useLeaveWarning } from "@/components/useLeaveWarning";
import type { FormErrors } from "@/lib/forms";
import { reach } from "@/lib/reach";
import type { CardDetail } from "./data";
import { DATE_TEXT } from "./EventForm";
import { stepsDraft } from "./BirthdayFields";
import { PageFields, readPage, type PageDraft, type Services } from "./PageFields";
import type { TemplateChoice } from "@/templates/registry";

export function CardEditForm({ card, templates, services }: { card: CardDetail; templates: TemplateChoice[]; services: Services }) {
  const [title, setTitle] = useState(card.title);
  const [partnerName, setPartnerName] = useState(card.partnerName ?? "");
  const [date, setDate] = useState(
    card.month ? { day: String(card.day), month: String(card.month), year: card.startYear ? String(card.startYear) : "" } : NO_DATE,
  );
  const [happenedOn, setHappenedOn] = useState(() => {
    const [year, month, day] = card.content.happenedOn?.split("-").map((n) => String(Number(n))) ?? [];
    return year && month && day ? { day, month, year } : NO_DATE;
  });
  const [page, setPage] = useState<PageDraft>({
    message: card.content.message ?? "",
    from: card.content.from ?? "",
    qualities: card.content.qualities?.join(", ") ?? "",
    ...stepsDraft(card.content.steps),
    photoIds: card.photoIds,
    track: card.track,
    templateId: card.templateId ?? "",
    remindBefore: card.remindDaysBefore.includes(1),
    remindOnDay: card.remindDaysBefore.includes(0),
    locked: card.lockedUntilDate,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [uploading, setUploading] = useState(false);
  const [saving, startSaving] = useTransition();
  // Compared as a whole, so changing a photo, song or scene counts as much as typing.
  const current = JSON.stringify([title, partnerName, date, happenedOn, page]);
  const [stored, setStored] = useState({ text: current, justNow: false });
  const changed = current !== stored.text;
  useLeaveWarning(changed && !saving);
  const dateText = DATE_TEXT[card.kind];
  const dateOptional = card.kind === "letter" || card.kind === "memory";

  return (
    <form
      className="space-y-7"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const reply = await reach(() => updateCardAction(card.id, { title, partnerName, date: readDate(date, dateOptional), happenedOn: readDate(happenedOn, true), ...readPage(card.kind, page) }));
          const result = "failed" in reply ? { errors: { form: reply.failed } } : reply.value;
          setErrors("errors" in result ? result.errors : {});
          if (!("errors" in result)) setStored({ text: current, justNow: true });
        });
      }}
    >
      {card.kind !== "birthday" && (
        <Field label="Title" error={errors.title}>{(p) => <input {...p} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      )}
      {card.kind === "anniversary" && (
        <Field label="Partner's name (optional)" error={errors.partnerName}>{(p) => <input {...p} className="input" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} />}</Field>
      )}
      {card.kind === "memory" && <DateField legend="When it happened (optional)" name="happenedOn" value={happenedOn} onChange={setHappenedOn} errors={errors} />}
      <DateField legend={dateText.legend} name="date" value={date} onChange={setDate} errors={errors} hint={dateText.hint} yearLabel={dateText.year} />
      <PageFields kind={card.kind} value={page} onChange={setPage} onBusy={setUploading} errors={errors} templates={templates} services={services}
        subject={{ title, partnerName, cardId: card.id, personId: card.personId, newName: null, turning: card.turning }} />
      {card.sharedWith > 1 && (
        <p className="text-muted">This event is for {card.sharedWith} people. Title, dates and reminders change for everyone; the message, photos and song change only here.</p>
      )}
      <FormMessage errors={errors} />
      <div className={`flex items-center gap-4 ${changed ? "save-bar" : ""}`}>
        <button className="btn-primary" disabled={saving || uploading}>{uploading ? "Waiting for photos…" : saving ? "Saving…" : "Save changes"}</button>
        <span role="status" className={changed ? "text-muted" : "font-semibold text-good"}>{changed ? "Not saved yet" : stored.justNow && "Saved"}</span>
      </div>
    </form>
  );
}
