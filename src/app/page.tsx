import type { Metadata } from "next";
import { Notice } from "@/components/Notice";
import { PlayfulGift } from "@/components/PlayfulGift";

export const metadata: Metadata = { title: "WithLove" };

export default function Home() {
  return <Notice balloons={7} art={<PlayfulGift />} title="Every gift here has its own link">If someone made you something, open the link they sent you.</Notice>;
}
