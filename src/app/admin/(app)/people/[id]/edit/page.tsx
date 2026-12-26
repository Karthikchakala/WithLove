import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageTitle } from "@/components/ui";
import { getPerson } from "@/features/people/data";
import { PersonForm } from "@/features/people/PersonForm";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "Edit details" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const person = z.uuid().safeParse(id).success ? await getPerson(await database(), id) : null;
  if (!person) notFound();
  return (
    <div className="max-w-2xl">
      <PageTitle>Edit {person.name}</PageTitle>
      <PersonForm person={person} />
    </div>
  );
}
