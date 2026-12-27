"use client";

import { useState, useTransition } from "react";
import { deleteEventAction, setExpiryAction, setStatusAction } from "@/app/admin/actions";
import { CopyButton } from "@/components/CopyButton";
import type { Person } from "@/features/people/data";
import { ShareButton } from "@/components/ShareButton";
import { reach } from "@/lib/reach";
import type { CardStatus } from "./data";
import { contactLinks } from "./describe";

type Props = {
  cardId: string;
  status: CardStatus;
  link: string;
  person: Person;
  lockedUntil: string | null;
  /** The last minute the link works, or null when it never closes. */
  closes: string | null;
};

export function CardActions({ cardId, status, link, person, lockedUntil, closes }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const save = (action: () => ReturnType<typeof setStatusAction>) =>
    start(async () => {
      const reply = await reach(action);
      if ("failed" in reply) return setError(reply.failed);
      const errors = reply.value;
      setError(errors ? Object.values(errors)[0]! : null);
    });

  const change = (next: "draft" | "ready" | "forwarded") => save(() => setStatusAction(cardId, next));
  const expire = (next: "reopen" | "never" | "usual") => save(() => setExpiryAction(cardId, next));

  const preview = <a href={`/admin/cards/${cardId}/preview`} target="_blank" className="btn-quiet w-full">Preview their page</a>;
  if (status === "unfinished") {
    return (
      <div className="space-y-3">
        <p className="text-muted">Check the preview, then mark it ready. The link doesn't work until you do.</p>
        {preview}
        <button className="btn-primary w-full" disabled={busy} onClick={() => change("ready")}>Mark as ready</button>
        {error && <p role="alert" className="text-danger">{error}</p>}
      </div>
    );
  }

  if (status === "expired") {
    return (
      <div className="space-y-3">
        <p className="text-muted">This link closed after {closes}. Anyone who opens it sees a short goodbye. Everything is still saved here.</p>
        <button className="btn-primary w-full" disabled={busy} onClick={() => expire("reopen")}>Reopen for 24 hours</button>
        <button className="btn-quiet w-full" disabled={busy} onClick={() => expire("never")}>Reopen with no time limit</button>
        {preview}
        {error && <p role="alert" className="text-danger">{error}</p>}
      </div>
    );
  }

  const apps = contactLinks(person, link);
  return (
    <div className="space-y-3">
      <p className="panel px-4 py-3 break-all">{link}</p>
      {lockedUntil && <p className="text-muted">Shows a countdown until {lockedUntil}.</p>}
      <p className="text-muted">{closes ? `Works until ${closes}.` : "Never expires."}</p>
      <CopyButton text={link} label="Copy link" className="btn-primary w-full" />
      <ShareButton link={link} className="btn-quiet w-full" />
      <div className="flex gap-2">
        {apps.map((app) => <a key={app.name} href={app.href} target="_blank" rel="noreferrer" className="btn-quiet min-w-0 flex-1 px-2">{app.name}</a>)}
      </div>
      {person.instagram && <p className="text-muted">Instagram can't be pre-filled, so copy the link first.</p>}
      {preview}
      {status === "ready" && <button className="btn-quiet w-full" disabled={busy} onClick={() => change("forwarded")}>I've forwarded it</button>}
      {status === "forwarded" && <button className="btn-text" disabled={busy} onClick={() => change("ready")}>I haven't sent it yet</button>}
      <button className="btn-text block" disabled={busy} onClick={() => expire(closes ? "never" : "usual")}>{closes ? "Turn expiry off" : "Turn expiry back on"}</button>
      {status !== "opened" && <button className="btn-text block" disabled={busy} onClick={() => change("draft")}>Turn the link off</button>}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}

export function DeleteEventButton({ cardId, sharedWith, memory = false }: { cardId: string; sharedWith: number; memory?: boolean }) {
  const what = memory ? "memory" : "event";
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!asking) return <button className="min-h-11 font-semibold text-danger hover:underline" onClick={() => setAsking(true)}>Delete {what}</button>;
  return (
    <div className="panel space-y-3 p-4">
      <p>
        {memory ? "Delete this memory? This can't be undone." : `Delete this event${sharedWith > 1 ? ` for all ${sharedWith} people` : ""}, including earlier years? The links stop working, and this can't be undone.`}
      </p>
      <div className="flex gap-2">
        <button className="btn bg-red-700 text-white hover:bg-red-800" disabled={busy} onClick={() => start(async () => {
          const reply = await reach(() => deleteEventAction(cardId));
          if ("failed" in reply) setError(reply.failed);
        })}>{busy ? "Deleting…" : `Delete ${what}`}</button>
        <button className="btn-quiet" autoFocus onClick={() => setAsking(false)}>Keep it</button>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
