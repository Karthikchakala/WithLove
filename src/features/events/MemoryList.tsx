import Link from "next/link";
import { formatDate } from "@/lib/dates";
import type { MemorySummary } from "./data";

/** Kept for the owner only, so there is no status or link to show. */
export function MemoryList({ memories }: { memories: MemorySummary[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {memories.map((m) => (
        <li key={m.id}>
          <Link href={`/admin/cards/${m.id}`} className="panel lift block h-full overflow-hidden">
            {/* Private photos come from our own signed route, which the image optimiser can't reach. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.cover && <img src={`/admin/api/photos/${m.cover}`} alt="" loading="lazy" className="aspect-[4/3] w-full bg-paper object-cover" />}
            <span className="block px-4 py-3">
              <span className="block truncate font-bold">{m.title}</span>
              <span className="block truncate text-muted">{m.people}</span>
              <span className="block text-muted">{m.happenedOn ? formatDate(m.happenedOn) : `${m.photos} ${m.photos === 1 ? "photo" : "photos"}`}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
