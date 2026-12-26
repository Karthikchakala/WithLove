import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageTitle } from "@/components/ui";
import { cardsForPerson } from "@/features/events/data";
import { getPerson } from "@/features/people/data";
import { PersonForm } from "@/features/people/PersonForm";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "Edit details" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const db = await database();
  const person = z.uuid().safeParse(id).success ? await getPerson(db, id) : null;
  if (!person) notFound();
  // Newest first, and the date of birth is the same on all of them.
  const birthday = (await cardsForPerson(db, id)).find((card) => card.kind === "birthday");
  return (
    <div className="max-w-2xl">
      <PageTitle>Edit {person.name}</PageTitle>
      <PersonForm person={person} />
      {(birthday || !person.paused) && (
        <p className="mt-8 border-t border-line pt-5 text-muted">
          Their date of birth is saved with their birthday.{" "}
          <Link href={birthday ? `/admin/cards/${birthday.id}` : `/admin/events/birthday?person=${id}`} className="font-semibold text-rose hover:underline">{birthday ? "Change date of birth" : "Add their birthday"}</Link>
        </p>
      )}
    </div>
  );
}
