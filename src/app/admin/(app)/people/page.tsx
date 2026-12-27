import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PageTitle } from "@/components/ui";
import { getCard } from "@/features/events/data";
import { listDeleted, listPeople } from "@/features/people/data";
import { PeopleList } from "@/features/people/PeopleList";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "People" };

export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string | string[] }> }) {
  await requireOwner();
  const db = await database();
  const birthday = z.uuid().safeParse((await searchParams).saved).data;
  const [active, paused, deleted, saved] = await Promise.all([listPeople(db), listPeople(db, true), listDeleted(db), birthday ? getCard(db, birthday) : null]);
  return (
    <>
      <PageTitle action={<Link href="/admin/people/new" className="btn-primary">Add person</Link>}>People</PageTitle>
      {saved && (
        <p role="status" className="mb-4 flex flex-wrap items-center gap-x-4">
          <span className="font-semibold text-good">{saved.personName}'s birthday is saved.</span>
          <Link href={`/admin/cards/${saved.id}`} className="btn-text">{saved.status === "unfinished" ? "Preview it and get the link" : "Open it again"}</Link>
        </p>
      )}
      <PeopleList active={active} paused={paused} deleted={deleted} />
    </>
  );
}
