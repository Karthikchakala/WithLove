import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Empty, PageTitle, SectionTitle } from "@/components/ui";
import { countOriginals } from "@/features/events/data";
import { recentReminders } from "@/features/reminders/data";
import { checkSetup, type CheckState } from "@/features/setup/checks";
import { ReminderTools } from "@/features/setup/ReminderTools";
import { requireOwner } from "@/lib/auth";
import { LOCAL_TEST_MODE } from "@/lib/config";
import { database } from "@/lib/db";
import { driveCanConnect } from "@/lib/drive";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Setup" };

const LOOK: Record<CheckState, { label: string; style: string }> = {
  working: { label: "Working", style: "text-good" },
  off: { label: "Not set up", style: "text-muted" },
  problem: { label: "Needs fixing", style: "text-danger" },
};

export default async function Page() {
  await requireOwner();
  const db = await database();
  const [reminders, photos] = await Promise.all([recentReminders(db), countOriginals(db)]);
  return (
    <>
      <PageTitle>Setup</PageTitle>
      <p className="-mt-3 mb-8 max-w-2xl text-muted">
        Every service this app uses, tried just now with your settings.
        {LOCAL_TEST_MODE && " You're in local test mode, so the database, photos and sign-in aren't needed yet."}
      </p>
      <Suspense fallback={<ul className="panel divide-y divide-line" aria-label="Checking">{Array.from({ length: 7 }, (_, i) => <li key={i} className="h-20 animate-pulse bg-paper" />)}</ul>}>
        <Checks />
      </Suspense>
      <p className="mt-4 text-muted">Settings live in <b>.env.local</b> (or <b>.env</b>) on this computer, and under Environment Variables on Vercel. Restart the app after changing them. <b>docs/setup.md</b> shows where each one comes from.</p>

      <section className="mt-12">
        <SectionTitle>Reminder emails</SectionTitle>
        <p className="mb-3 text-muted">You also get an email the first time someone opens their page.</p>
        <ReminderTools />
        {reminders.length === 0 ? <Empty>No reminders sent yet.</Empty> : (
          <ul className="panel divide-y divide-line">
            {reminders.map((r) => (
              <li key={`${r.cardId}${r.daysBefore}`} className="flex flex-wrap items-baseline justify-between gap-x-4 px-2 py-2.5">
                <Link href={`/admin/cards/${r.cardId}`} className="font-semibold hover:text-rose hover:underline">{r.personName}, {r.title}</Link>
                <span className="text-muted">
                  {r.daysBefore ? "Day before" : "On the day"} · {r.sent ? "Sent" : r.error ? "Failed" : "Sending"}{" "}
                  {new Date(r.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <SectionTitle>Backup</SectionTitle>
        <div className="space-y-3 border-y border-line px-2 py-4">
          <p>Download all your people, notes, events and messages as one file. Photos aren't in it.</p>
          <a href="/admin/api/backup" download className="btn-quiet">Download backup</a>
          <p className="text-muted">Keep the file private, because it has everyone's details and links. <b>docs/setup.md</b> shows how to restore it.</p>
        </div>
      </section>

      <section className="mt-12">
        <SectionTitle>Original photos</SectionTitle>
        <div className="space-y-3 border-y border-line px-2 py-4">
          <p>{photos.originals} of {photos.photos} photos have a full-size copy in your Google Drive, in a folder called WithLove originals.</p>
          {driveCanConnect() ? (
            <a href="/admin/api/drive/connect" className="btn-quiet">Connect Google Drive</a>
          ) : (
            <p className="text-muted">Add GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET, then a button to connect appears here. In Google, use this redirect address: <span className="break-all">{await siteUrl()}/admin/api/drive/callback</span></p>
          )}
        </div>
      </section>
    </>
  );
}

async function Checks() {
  const checks = await checkSetup(process.env);
  return (
    <ul className="panel divide-y divide-line">
      {checks.map((check) => (
        <li key={check.id} className="grid gap-x-6 gap-y-1 px-2 py-3 sm:grid-cols-[13rem_minmax(0,1fr)_auto] sm:items-center">
          <span className="min-w-0"><b className="block">{check.name}</b><span className="block text-sm text-muted">{check.use}</span></span>
          <span className="min-w-0 break-words">{check.message}</span>
          <span className={`w-fit text-sm font-semibold whitespace-nowrap ${LOOK[check.state].style}`}>{LOOK[check.state].label}</span>
        </li>
      ))}
    </ul>
  );
}
