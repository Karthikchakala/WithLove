import type { Metadata } from "next";
import { Notice } from "@/components/Notice";

export const metadata: Metadata = { title: "WithLove" };

export default function Home() {
  return <Notice title="Every gift here has its own link">If someone made you something, open the link they sent you.</Notice>;
}
