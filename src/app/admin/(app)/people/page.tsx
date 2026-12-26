import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageTitle } from "@/components/ui";
import { listPeople } from "@/features/people/data";
import { TIERS } from "@/features/people/schema";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "People" };

export default async function Page({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  await requireOwner();
  const archived = (await searchParams).archived === "1";
  const people = await listPeople(await database(), archived);

  return (
    <>
      <PageTitle action={<Link href="/admin/people/new" className="btn-primary">Add person</Link>}>
        {archived ? "Archived people" : "People"}
      </PageTitle>
      {people.length === 0 && (
        <Empty>{archived ? "No one is archived." : "No one here yet. Add a friend once, then link any number of events to them."}</Empty>
      )}
      {TIERS.map((tier) => {
        const group = people.filter((p) => p.tier === tier.id);
        if (group.length === 0) return null;
        return (
          <section key={tier.id} className="mb-8">
            <h2 className="mb-3 text-xl font-bold">
              {tier.label} <span className="font-normal text-muted">{tier.hint}</span>
            </h2>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/people/${p.id}`} className="panel block h-full px-5 py-4 hover:border-rose">
                    <span className="block truncate text-lg font-bold">{p.name}</span>
                    <span className="block truncate text-muted">{p.phone ?? `@${p.instagram}`}</span>
                    <span className="block text-muted">{p.events === 0 ? "No events yet" : p.events === 1 ? "1 event" : `${p.events} events`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <Link href={archived ? "/admin/people" : "/admin/people?archived=1"} className="btn-text">
        {archived ? "Back to people" : "Show archived"}
      </Link>
    </>
  );
}
