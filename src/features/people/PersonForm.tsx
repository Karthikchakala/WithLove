"use client";

import { useState, useTransition } from "react";
import { savePersonAction } from "@/app/admin/actions";
import { Field, FormMessage, Group } from "@/components/fields";
import { useLeaveWarning } from "@/components/useLeaveWarning";
import type { FormErrors } from "@/lib/forms";
import { reach } from "@/lib/reach";
import type { Person } from "./data";
import { TIERS } from "./schema";

export type PersonDraft = { name: string; nickname: string; phone: string; instagram: string; email: string; tier: number; note: string };
export const NEW_PERSON: PersonDraft = { name: "", nickname: "", phone: "", instagram: "", email: "", tier: 2, note: "" };

/** Shared by the People page and the "someone new" part of every event form. */
export function PersonFields({ value, onChange, errors, prefix = "", withNote }: {
  value: PersonDraft;
  onChange: (p: PersonDraft) => void;
  errors: FormErrors;
  prefix?: string;
  withNote: boolean;
}) {
  const bind = (key: Exclude<keyof PersonDraft, "tier">) => ({
    className: "input",
    value: value[key],
    onChange: (e: { target: { value: string } }) => onChange({ ...value, [key]: e.target.value }),
  });
  const error = (key: keyof PersonDraft) => errors[prefix + key];
  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Name" error={error("name")}>{(p) => <input {...p} {...bind("name")} autoComplete="off" />}</Field>
        <Field label="Nickname (optional)" hint="Used on their pages" error={error("nickname")}>{(p) => <input {...p} {...bind("nickname")} autoComplete="off" />}</Field>
        <Field label="Phone number" error={error("phone")}>{(p) => <input {...p} {...bind("phone")} type="tel" autoComplete="off" />}</Field>
        <Field label="Instagram ID" error={error("instagram")}>{(p) => <input {...p} {...bind("instagram")} autoCapitalize="none" autoComplete="off" />}</Field>
      </div>
      <Field label="Email (optional)" error={error("email")}>{(p) => <input {...p} {...bind("email")} type="email" autoComplete="off" />}</Field>
      <Group legend="Priority">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {TIERS.map((tier) => (
            <label key={tier.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 has-checked:border-rose has-checked:bg-rose/5">
              <input type="radio" name={`${prefix}tier`} checked={value.tier === tier.id} onChange={() => onChange({ ...value, tier: tier.id })} className="size-5 accent-berry" />
              <span><b>{tier.label}</b> <span className="text-muted">{tier.hint}</span></span>
            </label>
          ))}
        </div>
      </Group>
      {withNote && (
        <Field label="Notes and memories (optional)" hint="Only you see these. Add more on their profile." error={error("note")}>
          {(p) => <textarea {...p} {...bind("note")} rows={3} />}
        </Field>
      )}
    </>
  );
}

export function PersonForm({ person }: { person?: Person }) {
  const [draft, setDraft] = useState<PersonDraft>({
    ...NEW_PERSON,
    ...(person && {
      name: person.name, nickname: person.nickname ?? "", phone: person.phone ?? "",
      instagram: person.instagram ?? "", email: person.email ?? "", tier: person.tier,
    }),
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, startSaving] = useTransition();
  const [first] = useState(draft);
  useLeaveWarning(draft !== first && !saving);
  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const reply = await reach(() => savePersonAction(person?.id ?? null, draft));
          if ("failed" in reply) setErrors({ form: reply.failed });
          else if (reply.value) setErrors(reply.value.errors);
        });
      }}
    >
      <PersonFields value={draft} onChange={setDraft} errors={errors} withNote={!person} />
      <FormMessage errors={errors} />
      <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : person ? "Save details" : "Add person"}</button>
    </form>
  );
}
