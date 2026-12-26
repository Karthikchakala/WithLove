"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import type { FormErrors } from "@/lib/forms";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
};

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1.5 ${error ? "text-danger" : "text-muted"}`}>{note}</p>}
    </div>
  );
}

export function Group({ legend, hint, error, children }: { legend: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-semibold">{legend}</legend>
      {children}
      {(error ?? hint) && <p data-problem={error ? "" : undefined} className={`mt-1.5 ${error ? "text-danger" : "text-muted"}`}>{error ?? hint}</p>}
    </fieldset>
  );
}

export function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-berry" />
      <span>
        {label}
        {hint && <span className="block text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export type DateText = { day: string; month: string; year: string };
export const NO_DATE: DateText = { day: "", month: "", year: "" };

const number = (value: string) => (value.trim() === "" ? undefined : Number(value));
/** Blank optional dates become null; anything half-filled is sent on, so it can be explained. */
export function readDate(d: DateText, isOptional = false) {
  if (isOptional && !d.day && !d.month && !d.year) return null;
  return { day: number(d.day), month: number(d.month), year: number(d.year) ?? null };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type DateProps = { legend: string; name: string; value: DateText; onChange: (d: DateText) => void; errors: FormErrors; hint?: string; yearLabel?: string };

/** Three plain boxes: quicker than a calendar for birthdays, and the year can be left out. */
export function DateField({ legend, name, value, onChange, errors, hint, yearLabel = "Year" }: DateProps) {
  const error = errors[name] ?? errors[`${name}.day`] ?? errors[`${name}.month`] ?? errors[`${name}.year`];
  const set = (part: keyof DateText) => (e: { target: { value: string } }) => onChange({ ...value, [part]: e.target.value });
  const digits = { inputMode: "numeric", pattern: "[0-9]*", className: "input" } as const;
  return (
    <Group legend={legend} hint={hint} error={error}>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_6.5rem] gap-2">
        <input {...digits} aria-label="Day" placeholder="Day" maxLength={2} value={value.day} onChange={set("day")} aria-invalid={Boolean(errors[`${name}.day`])} />
        <select aria-label="Month" className="input" value={value.month} onChange={set("month")} aria-invalid={Boolean(errors[`${name}.month`])}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <input {...digits} aria-label={yearLabel} placeholder="Year" maxLength={4} value={value.year} onChange={set("year")} aria-invalid={Boolean(errors[`${name}.year`])} />
      </div>
    </Group>
  );
}

export function FormMessage({ errors }: { errors: FormErrors }) {
  const box = useRef<HTMLParagraphElement>(null);
  // On a phone the field can be several screens above the button, so go to it.
  useEffect(() => {
    if (errors.form) return;
    const problem = box.current?.closest("form")?.querySelector<HTMLElement>('[aria-invalid="true"], [data-problem]');
    problem?.focus({ preventScroll: true });
    problem?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [errors]);
  if (Object.keys(errors).length === 0) return null;
  return (
    <p ref={box} role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-danger">
      {errors.form ?? "Not saved yet. Fix the fields marked in red."}
    </p>
  );
}
