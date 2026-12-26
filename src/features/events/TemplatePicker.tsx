"use client";

import { useId } from "react";
import { Group } from "@/components/fields";
import type { TemplateChoice } from "@/templates/registry";

type Props = {
  templates: readonly TemplateChoice[];
  none: { label: string; hint: string };
  value: string;
  onChange: (id: string) => void;
  /** How many photos are on the page so far. */
  photos: number;
  error?: string;
};

/** Pictures of every scene this page can have. Radio buttons underneath, so arrow keys work. */
export function TemplatePicker({ templates, none, value, onChange, photos, error }: Props) {
  const name = useId();
  const chosen = templates.find((t) => t.id === value);
  const [least, most] = chosen?.photos ?? [0, 0];
  const advice = !chosen ? none.hint
    : `${chosen.concept} ${photos < least ? `Best with at least ${least} ${least === 1 ? "photo" : "photos"}.` : photos > most ? `Shows the first ${most} photos; all of them appear below the scene.` : ""}`;
  const option = (id: string, label: string, picture: React.ReactNode) => (
    <label key={id} className="group relative cursor-pointer">
      <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="peer sr-only" />
      <span className="block overflow-hidden rounded-2xl border-2 border-line bg-surface transition duration-200 group-hover:-translate-y-0.5 group-hover:border-rose/50 peer-checked:border-rose peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-rose">
        {picture}
        <span className="block px-3 py-2 leading-tight font-semibold">{label}</span>
      </span>
      <span aria-hidden className="absolute top-2 right-2 hidden size-7 place-items-center rounded-full bg-berry text-white peer-checked:grid">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
      </span>
    </label>
  );
  return (
    <Group legend="Scene" error={error}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {option("", none.label, (
          <span className="grid aspect-[4/5] place-items-center bg-gradient-to-b from-[#fbd9e2] to-[#fdf0dc] dark:from-[#4d2340] dark:to-[#2d1e36]">
            <svg viewBox="0 0 24 24" className="size-12 text-rose" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 20h16M5 20v-7h14v7M5 16c2 1.500 3 1.500 4.700 0s2.900-1.500 4.600 0 2.700 1.500 4.700 0M12 13V9M12 6.500c1-1 .8-2 0-3-.8 1-1 2 0 3z" />
            </svg>
          </span>
        ))}
        {templates.map((t) => option(t.id, t.name, (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/scenes/${t.id}.webp`} alt="" width={320} height={400} loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover" />
        )))}
      </div>
      {!error && <p className="mt-3 text-muted" aria-live="polite">{advice}</p>}
    </Group>
  );
}
