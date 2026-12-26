"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { chooseDraftAction, writeDraftsAction } from "@/app/admin/actions";
import { Field } from "@/components/fields";
import { reach } from "@/lib/reach";
import type { EventKind } from "@/features/events/schema";
import { LANGUAGES, TONES, type Draft } from "./options";

/** Who and what the message is for, taken from the form around it. */
export type DraftSubject = {
  kind: EventKind;
  title: string | null;
  partnerName: string | null;
  cardId: string | null;
  personId: string | null;
  newName: string | null;
  turning: number | null;
};

export function WriteHelp({ subject, ready, onUse }: { subject: DraftSubject; ready: boolean; onUse: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [tone, setTone] = useState<string>("warm");
  const [language, setLanguage] = useState<string>("English");
  const [mention, setMention] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [writing, start] = useTransition();

  if (!open) {
    return <button type="button" className="btn-quiet mt-3" onClick={() => setOpen(true)}><Spark /> Help me write</button>;
  }
  if (!ready) {
    return <p className="panel mt-3 px-4 py-3 text-muted">Writing help needs a free Gemini key. <Link href="/admin/setup" className="font-semibold text-rose underline">See how to add it</Link>.</p>;
  }
  return (
    <div className="panel reveal mt-3 space-y-4 p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Tone">{(p) => <select {...p} className="input" value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>}</Field>
        <Field label="Language">{(p) => <select {...p} className="input" value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>}</Field>
      </div>
      <Field label="Anything to include? (optional)">{(p) => <input {...p} className="input" value={mention} onChange={(e) => setMention(e.target.value)} placeholder="The night we missed the last train" />}</Field>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={writing} onClick={() => start(async () => {
          const reply = await reach(() => writeDraftsAction({ ...subject, tone, language, mention }));
          const result = "failed" in reply ? { error: reply.failed } : reply.value;
          setError("error" in result ? result.error : null);
          if ("drafts" in result) setDrafts(result.drafts);
        })}>{writing ? "Writing…" : drafts.length ? "Write three more" : "Write three versions"}</button>
        <button type="button" className="btn-quiet" onClick={() => setOpen(false)}>Close</button>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {drafts.length > 0 && (
        <ul className="space-y-3" aria-label="Suggested messages" aria-busy={writing}>
          {drafts.map((draft) => (
            <li key={draft.id ?? draft.text} className="reveal rounded-xl bg-paper p-4">
              <p className="break-words whitespace-pre-line">{draft.text}</p>
              <button type="button" className="btn-text" onClick={() => {
                onUse(draft.text);
                setOpen(false);
                if (draft.id) void chooseDraftAction(draft.id).catch(() => {});
              }}>Use this one</button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted">
        Sends their first name or nickname, the occasion, your notes about them and up to three earlier messages to Google Gemini. On the free plan Google may use this to improve its products.
        Notes marked "Never mention" and ones you've kept private are never sent.
      </p>
    </div>
  );
}

const Spark = () => (
  <svg viewBox="0 0 24 24" className="size-5 text-rose" fill="currentColor" aria-hidden><path d="M11 3l1.900 5.600L18.500 10.500l-5.600 1.900L11 18l-1.900-5.600L3.500 10.500l5.600-1.900zM18.500 15l.9 2.600 2.600.9-2.600.9-.9 2.600-.9-2.600-2.600-.9 2.600-.9z" /></svg>
);
