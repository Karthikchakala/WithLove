"use client";

import { useState } from "react";
import { NEW_PERSON, PersonFields, type PersonDraft } from "@/features/people/PersonForm";
import type { FormErrors } from "@/lib/forms";

type Choice = { id: string; name: string; tier: number };
type Props = {
  people: Choice[];
  many: boolean;
  selected: string[];
  onSelect: (ids: string[]) => void;
  newPerson: PersonDraft | null;
  onNewPerson: (p: PersonDraft | null) => void;
  errors: FormErrors;
};

export function PeoplePicker({ people, many, selected, onSelect, newPerson, onNewPerson, errors }: Props) {
  const [filter, setFilter] = useState("");
  const shown = people.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const toggle = (id: string) => {
    if (many) return onSelect(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    onSelect([id]);
    onNewPerson(null);
  };
  const addNew = () => {
    if (!many) onSelect([]);
    onNewPerson(NEW_PERSON);
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-semibold">{many ? "Who is this for? Each person gets their own link" : "Who is this for?"}</legend>
      {people.length > 0 && (
        <div className="panel overflow-hidden">
          {(people.length > 8 || many) && (
            <div className="flex flex-wrap items-center gap-x-4 border-b border-line p-2">
              {people.length > 8 && <input type="search" aria-label="Find a person" placeholder="Find a person" className="input sm:w-56" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />}
              {many && [1, 2, 3].filter((tier) => people.some((p) => p.tier === tier)).map((tier) => (
                <button key={tier} type="button" className="btn-text px-2" onClick={() => onSelect([...new Set([...selected, ...people.filter((p) => p.tier === tier).map((p) => p.id)])])}>
                  Add all Tier {tier}
                </button>
              ))}
              {many && selected.length > 0 && <button type="button" className="min-h-11 px-2 text-muted hover:text-ink" onClick={() => onSelect([])}>Clear {selected.length}</button>}
            </div>
          )}
          <ul className="max-h-64 overflow-y-auto">
            {shown.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 hover:bg-paper has-checked:bg-rose/5">
                  <input type={many ? "checkbox" : "radio"} name="person" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} className="size-5 shrink-0 accent-berry" />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-muted">Tier {p.tier}</span>
                </label>
              </li>
            ))}
            {shown.length === 0 && <li className="px-4 py-3 text-muted">No one matches "{filter}".</li>}
          </ul>
        </div>
      )}
      {newPerson ? (
        <div className="panel mt-3 space-y-5 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <b>Someone new</b>
            <button type="button" className="min-h-11 px-2 text-muted hover:text-ink" onClick={() => onNewPerson(null)}>Cancel</button>
          </div>
          <PersonFields value={newPerson} onChange={onNewPerson} errors={errors} prefix="newPerson." withNote />
        </div>
      ) : (
        <button type="button" className="btn-text" onClick={addNew}>Add someone new</button>
      )}
      {errors.personIds && <p data-problem className="text-danger">{errors.personIds}</p>}
    </fieldset>
  );
}
