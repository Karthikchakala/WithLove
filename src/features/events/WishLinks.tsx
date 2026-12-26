"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setAllReadyAction, setStatusAction } from "@/app/admin/actions";
import { CopyButton } from "@/components/CopyButton";
import { StatusBadge } from "@/components/ui";
import type { FormErrors } from "@/lib/forms";
import { reach } from "@/lib/reach";
import type { WishLink } from "./data";
import { contactLinks } from "./describe";

/** Everyone a wish is for, each with their own link to pass on. Nothing is sent from here. */
export function WishLinks({ cardId, links, site }: { cardId: string; links: WishLink[]; site: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const save = (action: () => Promise<FormErrors | null>) =>
    start(async () => {
      const reply = await reach(action);
      if ("failed" in reply) return setError(reply.failed);
      setError(reply.value ? Object.values(reply.value)[0]! : null);
    });
  const waiting = links.filter((l) => l.status === "unfinished").length;
  return (
    <div className="space-y-3">
      {waiting > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button className="btn-primary" disabled={busy} onClick={() => save(() => setAllReadyAction(cardId))}>{waiting === links.length ? "Mark all as ready" : `Mark the other ${waiting} as ready`}</button>
          <span className="text-muted">Links work once they're ready.</span>
        </div>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <ul className="panel divide-y divide-line">
        {links.map((l) => {
          const url = `${site}/c/${l.token}`;
          const on = !l.paused && l.status !== "unfinished" && l.status !== "expired";
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
              <span className="flex min-w-0 flex-1 basis-48 items-center gap-2.5">
                <Link href={`/admin/cards/${l.id}`} aria-current={l.id === cardId ? "page" : undefined} className="truncate py-2 font-bold hover:text-rose hover:underline">{l.personName}</Link>
                {l.paused ? <span className="text-muted">Paused</span> : <StatusBadge status={l.status} />}
              </span>
              {on && (
                <span className="flex flex-wrap items-center gap-x-4">
                  {contactLinks(l, url).map((app) => <a key={app.name} href={app.href} target="_blank" rel="noreferrer" aria-label={`${app.name} for ${l.personName}`} className="btn-text inline-flex items-center">{app.name}</a>)}
                  {l.status === "ready" && <button className="btn-text" disabled={busy} onClick={() => save(() => setStatusAction(l.id, "forwarded"))}>I've sent it</button>}
                  <CopyButton text={url} label={`Copy ${l.personName}'s link`} short />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
