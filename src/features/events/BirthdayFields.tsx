"use client";

import { DateField, Field, NO_DATE, readDate, type DateText } from "@/components/fields";
import type { FormErrors } from "@/lib/forms";
import type { BirthdaySteps } from "./schema";

/** The extra steps as typed: one thing per line, which is quicker than a box for each. */
export type StepsDraft = { loves: string; story: string; wishes: string; places: string; keepTitle: string; keepDate: DateText };

const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

export function stepsDraft(steps?: BirthdaySteps): StepsDraft {
  const date = steps?.keep?.date;
  return {
    loves: steps?.loves.join("\n") ?? "",
    story: steps?.story.join("\n\n") ?? "",
    wishes: steps?.wishes.join("\n") ?? "",
    places: steps?.places.map((p) => (p.note ? `${p.name}: ${p.note}` : p.name)).join("\n") ?? "",
    keepTitle: steps?.keep?.title ?? "",
    keepDate: date ? { day: String(date.day), month: String(date.month), year: String(date.year) } : NO_DATE,
  };
}

export function readSteps(d: StepsDraft) {
  return {
    loves: lines(d.loves),
    story: d.story.split(/\n\s*\n/).map((chapter) => chapter.trim()).filter(Boolean),
    wishes: lines(d.wishes),
    places: lines(d.places).map((line) => {
      const colon = line.indexOf(":");
      return colon > 0 ? { name: line.slice(0, colon).trim(), note: line.slice(colon + 1).trim() } : { name: line, note: null };
    }),
    // Half-filled is sent on, so the missing half can be pointed out.
    keep: d.keepTitle.trim() || readDate(d.keepDate, true) ? { title: d.keepTitle, date: readDate(d.keepDate) } : null,
  };
}

const BOXES = [
  { key: "loves", rows: 4, label: "What I love about you (optional)", hint: "One per line. They win these from a claw machine. Left empty, it uses your words for them.", example: "The way you laugh at your own jokes\nYou always pick up the phone" },
  { key: "story", rows: 6, label: "Our story (optional)", hint: "Leave an empty line to start a new chapter. Skipped when empty.", example: "We met on the first day of college…\n\nThen came the trip where everything went wrong…" },
  { key: "wishes", rows: 4, label: "Wishes for their year (optional)", hint: "One per line. They fly out of a jar of stars. Left empty, it uses four kind ones.", example: "A year full of good food\nMore trips together" },
  { key: "places", rows: 3, label: "Our places (optional)", hint: "One per line, with a memory after a colon if you like. Skipped when empty.", example: "Goa: the sunrise we nearly missed\nCollege canteen" },
] as const;

/** Everything between the letter and the cake that needs words. */
export function BirthdayFields({ value, onChange, errors }: { value: StepsDraft; onChange: (change: Partial<StepsDraft>) => void; errors: FormErrors }) {
  const problem = (key: string) => Object.entries(errors).find(([path]) => path === `steps.${key}` || path.startsWith(`steps.${key}.`))?.[1];
  const dateErrors = Object.fromEntries(Object.entries(errors).filter(([path]) => path.startsWith("steps.keep.date")).map(([path, text]) => [path.replace("steps.keep.", "keep."), text]));
  return (
    <>
      {BOXES.map(({ key, rows, label, hint, example }) => (
        <Field key={key} label={label} hint={hint} error={problem(key)}>
          {(p) => <textarea {...p} className="input" rows={rows} value={value[key]} onChange={(e) => onChange({ [key]: e.target.value })} placeholder={example} />}
        </Field>
      ))}
      <Field label="A date to keep (optional)" hint="Something to look forward to. Left empty, the calendar shows their birthday." error={errors["steps.keep.title"]}>
        {(p) => <input {...p} className="input" value={value.keepTitle} onChange={(e) => onChange({ keepTitle: e.target.value })} placeholder="Dinner, just us" />}
      </Field>
      <DateField legend="When is it? (optional)" name="keep.date" value={value.keepDate} onChange={(keepDate) => onChange({ keepDate })} errors={dateErrors} />
    </>
  );
}
