"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="panel mx-auto mt-6 max-w-lg p-6 text-center sm:p-8" role="alert">
      <h1 className="font-title text-3xl">This page didn&apos;t load</h1>
      <p className="mt-2 text-muted">Your saved events are safe. If it keeps happening, the Setup page shows which service isn&apos;t answering.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button className="btn-primary" onClick={() => retry()}>Try again</button>
        <Link href="/admin/setup" className="btn-quiet">Open Setup</Link>
      </div>
    </div>
  );
}
