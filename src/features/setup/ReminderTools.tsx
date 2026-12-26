"use client";

import { useState, useTransition } from "react";
import { runRemindersAction, sendTestEmailAction } from "@/app/admin/actions";
import { reach } from "@/lib/reach";

export function ReminderTools() {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (action: () => Promise<string>) => start(async () => {
    const reply = await reach(action);
    setMessage("failed" in reply ? reply.failed : reply.value);
  });
  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => run(sendTestEmailAction)}>Send me a test email</button>
        <button className="btn-quiet" disabled={busy} onClick={() => run(runRemindersAction)}>Send what's due now</button>
        <a className="btn-quiet" href="/admin/api/reminder-preview" target="_blank">See the email</a>
      </div>
      <p role="status" className="mt-3 min-h-6 font-semibold">{busy ? "Working…" : message}</p>
    </div>
  );
}
