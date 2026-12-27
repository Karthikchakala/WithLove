"use client";

import { useState, useTransition } from "react";
import { addNoteAction, deleteNoteAction, deletePersonAction, setPausedAction, shareNoteAction, updateNoteAction } from "@/app/admin/actions";
import { CopyButton } from "@/components/CopyButton";
import { reach } from "@/lib/reach";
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
            <dd className="truncate"><a href={row.href} target="_blank" rel="noreferrer" className="font-semibold hover:text-rose hover:underline">{row.text}</a></dd>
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
            const reply = await reach(() => addNoteAction(personId, { kind, body, aiAllowed: true }));
            if ("failed" in reply) return setError(reply.failed);
            const errors = reply.value;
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
        {error && <p role="alert" className="text-danger">{error}</p>}
      </form>
      <ul className="mt-4 space-y-2">
        {notes.map((note) => (
          <NoteItem key={note.id} personId={personId} note={note} />
        ))}
      </ul>
    </>
  );
}

function NoteItem({ personId, note }: { personId: string; note: Note }) {
  /** What's being typed while editing, or null. */
  const [draft, setDraft] = useState<Pick<Note, "kind" | "body"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const change = (run: () => Promise<void>) =>
    start(async () => {
      const reply = await reach(run);
      setError("failed" in reply ? reply.failed : null);
    });
  if (draft) {
    return (
      <li className="panel p-3">
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const reply = await reach(() => updateNoteAction(personId, note.id, draft));
              if ("failed" in reply) return setError(reply.failed);
              const errors = reply.value;
              setError(errors ? (errors.body ?? errors.form ?? "That didn't save.") : null);
              if (!errors) setDraft(null);
            });
          }}
        >
          <textarea aria-label="Note" className="input" rows={4} autoFocus value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <select aria-label="Kind of note" className="input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Note["kind"] })}>
            {NOTE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy || draft.body.trim() === ""}>{busy ? "Saving…" : "Save note"}</button>
            <button type="button" className="btn-quiet" disabled={busy} onClick={() => { setDraft(null); setError(null); }}>Cancel</button>
          </div>
          {error && <p role="alert" className="text-danger">{error}</p>}
        </form>
      </li>
    );
  }
  return (
    <li className="panel px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <b className={note.kind === "avoid" ? "text-danger" : "text-muted"}>{NOTE_KINDS.find((k) => k.id === note.kind)!.label}</b>
        <span className="flex gap-4">
          <button className="text-muted hover:text-ink" disabled={busy} aria-label={`Edit note: ${note.body.slice(0, 40)}`} onClick={() => setDraft({ kind: note.kind, body: note.body })}>Edit</button>
          <button className="text-muted hover:text-danger" disabled={busy} aria-label={`Delete note: ${note.body.slice(0, 40)}`} onClick={() => change(() => deleteNoteAction(personId, note.id))}>Delete</button>
        </span>
      </div>
      <p className="break-words whitespace-pre-line">{note.body}</p>
      {note.kind === "avoid" ? <p className="mt-1 text-sm text-muted">Never shared with writing help</p> : (
        <label className="mt-1 flex min-h-9 cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="size-4 accent-berry" checked={note.aiAllowed} disabled={busy} onChange={(e) => { const on = e.target.checked; change(() => shareNoteAction(personId, note.id, on)); }} />
          Writing help may use this
        </label>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </li>
  );
}

/** Pausing and deleting someone, on their profile and in the list of people. */
export function PersonActions({ person }: { person: Pick<Person, "id" | "name" | "paused"> }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (action: () => Promise<void>) =>
    start(async () => {
      const reply = await reach(action);
      setError("failed" in reply ? reply.failed : null);
    });
  return (
    <div>
      {asking ? (
        <div className="reveal space-y-3">
          <p>Delete {person.name}? Their links stop working now. You can restore them, with everything saved for them, for 30 days.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn bg-red-700 text-white hover:bg-red-800" disabled={busy} onClick={() => run(() => deletePersonAction(person.id))}>{busy ? "Deleting…" : `Delete ${person.name}`}</button>
            <button className="btn-quiet" autoFocus disabled={busy} onClick={() => setAsking(false)}>Keep them</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5">
          <button className="btn-text" disabled={busy} aria-label={`${person.paused ? "Resume" : "Pause"} ${person.name}`} onClick={() => run(() => setPausedAction(person.id, !person.paused))}>{person.paused ? "Resume" : "Pause"}</button>
          <button className="min-h-11 font-semibold text-danger hover:underline" disabled={busy} aria-label={`Delete ${person.name}`} onClick={() => setAsking(true)}>Delete</button>
        </div>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
