import type { Metadata } from "next";
import { PageTitle } from "@/components/ui";
import { PersonForm } from "@/features/people/PersonForm";
import { requireOwner } from "@/lib/auth";

export const metadata: Metadata = { title: "Add person" };

export default async function Page() {
  await requireOwner();
  return (
    <div className="max-w-2xl">
      <PageTitle>Add a person</PageTitle>
      <PersonForm />
    </div>
  );
}
