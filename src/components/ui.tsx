import type { ReactNode } from "react";
import type { CardStatus } from "@/features/events/data";
import type { EventKind } from "@/features/events/schema";

const STATUS: Record<CardStatus, { label: string; style: string }> = {
  unfinished: { label: "Unfinished", style: "bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200" },
  ready: { label: "Ready", style: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/20 dark:text-emerald-200" },
  forwarded: { label: "Forwarded", style: "bg-sky-100 text-sky-900 dark:bg-sky-400/20 dark:text-sky-200" },
  opened: { label: "Opened", style: "bg-violet-100 text-violet-900 dark:bg-violet-400/20 dark:text-violet-200" },
  expired: { label: "Expired", style: "bg-stone-200 text-stone-800 dark:bg-stone-400/20 dark:text-stone-200" },
};

export function StatusBadge({ status }: { status: CardStatus }) {
  const { label, style } = STATUS[status];
  return <span className={`status-badge inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${style}`}>{label}</span>;
}

const KIND_ART: Record<EventKind, { tint: string; path: string }> = {
  birthday: { tint: "bg-[#fbd3dd] text-[#97204a] dark:bg-[#97204a]/70 dark:text-[#fbd3dd]", path: "M4 20h16M5 20v-7h14v7M5 16c2 1.5 3 1.5 4.7 0s2.900-1.500 4.600 0 2.700 1.500 4.700 0M12 13V9M12 6.500c1-1 .8-2 0-3-.8 1-1 2 0 3z" },
  letter: { tint: "bg-[#fbe6b4] text-[#7a5200] dark:bg-[#7a5200]/70 dark:text-[#fbe6b4]", path: "M3 6h18v12H3zM3 7l9 6.500L21 7" },
  memory: { tint: "bg-[#c9ecd9] text-[#14593a] dark:bg-[#14593a]/70 dark:text-[#c9ecd9]", path: "M3 7h4l2-2h6l2 2h4v12H3zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" },
  festival: { tint: "bg-[#ffd9bd] text-[#8a3c06] dark:bg-[#8a3c06]/70 dark:text-[#ffd9bd]", path: "M4 14c1 4 4 6 8 6s7-2 8-6zM12 11c2-2 1.500-4.500 0-7-1.500 2.500-2 5 0 7z" },
  anniversary: { tint: "bg-[#ddd0f7] text-[#4c2b8a] dark:bg-[#4c2b8a]/70 dark:text-[#ddd0f7]", path: "M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z" },
  other: { tint: "bg-[#cbe5f7] text-[#134d73] dark:bg-[#134d73]/70 dark:text-[#cbe5f7]", path: "M12 3.500l2.500 5.300 5.800.7-4.300 4 1.100 5.700L12 16.400l-5.100 2.800L8 13.500l-4.300-4 5.800-.7z" },
};

export function KindIcon({ kind, large = false }: { kind: EventKind; large?: boolean }) {
  const { tint, path } = KIND_ART[kind];
  return (
    <span className={`kind-icon grid shrink-0 place-items-center rounded-xl ${tint} ${large ? "size-12" : "size-10"}`}>
      <svg viewBox="0 0 24 24" className={large ? "size-7" : "size-6"} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={path} />
      </svg>
    </span>
  );
}

export function PageTitle({ children, back, action }: { children: ReactNode; back?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-3xl leading-tight text-balance break-words sm:text-4xl">{children}</h1>
        {action}
      </div>
    </div>
  );
}

export const SectionTitle = ({ children }: { children: ReactNode }) => <h2 className="mb-3 text-xl font-bold">{children}</h2>;

export function Empty({ children }: { children: ReactNode }) {
  return <p className="panel border-dashed px-5 py-6 text-muted">{children}</p>;
}
