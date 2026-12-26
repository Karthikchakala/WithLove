import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { GiftPage } from "@/features/gift/GiftPage";
import { loadPreview } from "@/features/gift/load";
import { requireOwner } from "@/lib/auth";
import { database } from "@/lib/db";

export const metadata: Metadata = { title: "Preview" };

/** Exactly what they'll see, at any stage. Never counts as opened. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const card = z.uuid().safeParse(id).success ? await loadPreview(await database(), id) : null;
  if (!card) notFound();
  return <GiftPage card={card} />;
}
