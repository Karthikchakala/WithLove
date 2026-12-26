import type { Metadata } from "next";
import { BlowTest } from "./BlowTest";

export const metadata: Metadata = { title: "Blow test" };

export default function Page() {
  return <BlowTest />;
}
