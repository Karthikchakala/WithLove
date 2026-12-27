import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { listDeleted, listPeople } from "@/features/people/data";
import { PeopleList } from "@/features/people/PeopleList";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "People" };

export default async function Page() {
  await requireOwner();
  const db = await database();
  const [active, paused, deleted] = await Promise.all([listPeople(db), listPeople(db, true), listDeleted(db)]);
  return (
    <>
      <PageTitle action={<Link href="/admin/people/new" className="btn-primary">Add person</Link>}>People</PageTitle>
      <PeopleList active={active} paused={paused} deleted={deleted} />
    </>
  );
}
