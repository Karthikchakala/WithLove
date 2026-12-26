"use client";

import { useState, useTransition } from "react";
import { addNoteAction, deleteNoteAction, setArchivedAction } from "@/app/admin/actions";
import { CopyButton } from "@/components/CopyButton";
import type { Note, Person } from "./data";
import { NOTE_KINDS } from "./schema";

export function ContactDetails({ person }: { person: Person }) {
  const rows = [
    person.phone && { label: "Phone", text: person.phone, copy: person.phone, href: `tel:${person.phone}` },
    person.instagram && { label: "Instagram", text: `@${person.instagram}`, copy: person.instagram, href: `https://www.instagram.com/${person.instagram}/` },
    person.email && { label: "Email", text: person.email, copy: person.email, href: `mailto:${person.email}` },
  ].filter((row) => row !== null && row !== "");
  return (
    <dl className="panel divide-y divide-line">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2 py-1.5 pr-2 pl-4">
          <div className="min-w-0 flex-1">
            <dt className="text-muted">{row.label}</dt>
            <dd className="truncate"><a href={row.href} target="_blank" rel="noreferrer" className="font-semibold hover:text-berry hover:underline">{row.text}</a></dd>
          </div>
          <CopyButton text={row.copy} label={`Copy ${row.label.toLowerCase()}`} short />
        </div>
      ))}
    </dl>
  );
}

export function Notes({ personId, notes }: { personId: string; notes: Note[] }) {
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<Note["kind"]>("memory");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const errors = await addNoteAction(personId, { kind, body });
            setError(errors ? (errors.body ?? errors.form ?? "That didn't save.") : null);
            if (!errors) setBody("");
          });
        }}
      >
        <textarea aria-label="New note" className="input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Something worth remembering" />
        <div className="flex gap-2">
          <select aria-label="Kind of note" className="input" value={kind} onChange={(e) => setKind(e.target.value as Note["kind"])}>
            {NOTE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
          <button className="btn-quiet shrink-0" disabled={busy || body.trim() === ""}>Add note</button>
        </div>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </form>
      <ul className="mt-4 space-y-2">
        {notes.map((note) => (
          <li key={note.id} className="panel px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <b className={note.kind === "avoid" ? "text-red-800" : "text-muted"}>{NOTE_KINDS.find((k) => k.id === note.kind)!.label}</b>
              <button className="text-muted hover:text-red-700" disabled={busy} aria-label={`Delete note: ${note.body.slice(0, 40)}`} onClick={() => start(() => deleteNoteAction(personId, note.id))}>Delete</button>
            </div>
            <p className="break-words whitespace-pre-line">{note.body}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ArchiveButton({ personId, archived }: { personId: string; archived: boolean }) {
  const [busy, start] = useTransition();
  return (
    <div>
      <button className="btn-quiet" disabled={busy} onClick={() => start(() => setArchivedAction(personId, !archived))}>
        {archived ? "Bring back" : "Archive person"}
      </button>
      {!archived && <p className="mt-2 text-muted">Stops their events coming up. Nothing is deleted.</p>}
    </div>
  );
}
