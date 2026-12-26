"use client";

import { useState, useTransition } from "react";
import { deleteEventAction, setStatusAction } from "@/app/admin/actions";
import { CopyButton } from "@/components/CopyButton";
import type { Person } from "@/features/people/data";
import type { CardStatus } from "./data";

type Props = { cardId: string; status: CardStatus; link: string; pageBuilt: boolean; person: Person; lockedUntil: string | null };

export function CardActions({ cardId, status, link, pageBuilt, person, lockedUntil }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const change = (next: "draft" | "ready" | "forwarded") =>
    start(async () => {
      const errors = await setStatusAction(cardId, next);
      setError(errors ? Object.values(errors)[0]! : null);
    });

  if (!pageBuilt) {
    return <p className="panel px-4 py-3 text-muted">Saved. The page they'll open for this category isn't built yet, so there's no link to send.</p>;
  }
  const preview = <a href={`/admin/cards/${cardId}/preview`} target="_blank" className="btn-quiet w-full">Preview their page</a>;
  if (status === "unfinished") {
    return (
      <div className="space-y-3">
        <p className="text-muted">Check the preview, then mark it ready. The link doesn't work until you do.</p>
        {preview}
        <button className="btn-primary w-full" disabled={busy} onClick={() => change("ready")}>Mark as ready</button>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </div>
    );
  }

  const text = encodeURIComponent(link);
  const apps = [
    person.phone && { name: "WhatsApp", href: `https://wa.me/${person.phone.slice(1)}?text=${text}` },
    person.instagram && { name: "Instagram", href: `https://ig.me/m/${person.instagram}` },
    person.email && { name: "Email", href: `mailto:${person.email}?body=${text}` },
  ].filter((app) => app !== null && app !== "");
  return (
    <div className="space-y-3">
      <p className="panel px-4 py-3 break-all">{link}</p>
      {lockedUntil && <p className="text-muted">Shows a countdown until {lockedUntil}.</p>}
      <CopyButton text={link} label="Copy link" className="btn-primary w-full" />
      <div className="flex gap-2">
        {apps.map((app) => <a key={app.name} href={app.href} target="_blank" rel="noreferrer" className="btn-quiet min-w-0 flex-1 px-2">{app.name}</a>)}
      </div>
      {person.instagram && <p className="text-muted">Instagram can't be pre-filled, so copy the link first.</p>}
      {preview}
      {status === "ready" && <button className="btn-quiet w-full" disabled={busy} onClick={() => change("forwarded")}>I've forwarded it</button>}
      {status === "forwarded" && <button className="btn-text" disabled={busy} onClick={() => change("ready")}>I haven't sent it yet</button>}
      {status !== "opened" && <button className="btn-text block" disabled={busy} onClick={() => change("draft")}>Turn the link off</button>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
  );
}

export function DeleteEventButton({ cardId, sharedWith }: { cardId: string; sharedWith: number }) {
  const [asking, setAsking] = useState(false);
  const [busy, start] = useTransition();
  if (!asking) return <button className="min-h-11 font-semibold text-red-700 hover:underline" onClick={() => setAsking(true)}>Delete event</button>;
  return (
    <div className="panel space-y-3 p-4">
      <p>
        Delete this event{sharedWith > 1 ? ` for all ${sharedWith} people` : ""}, including earlier years? The links stop working, and this can't be undone.
      </p>
      <div className="flex gap-2">
        <button className="btn bg-red-700 text-white hover:bg-red-800" disabled={busy} onClick={() => start(() => deleteEventAction(cardId))}>Delete event</button>
        <button className="btn-quiet" onClick={() => setAsking(false)}>Keep it</button>
      </div>
    </div>
  );
}
