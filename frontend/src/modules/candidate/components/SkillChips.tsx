"use client";

import { useState, type KeyboardEvent } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import type { ReviewValues } from "../schema/review.schema";

// The skills as removable chips, plus a box to add more (Enter or the Add button).
export function SkillChips() {
  const { control, formState } = useFormContext<ReviewValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "skills" });
  const [draft, setDraft] = useState("");

  function add() {
    const name = draft.trim();
    if (!name) return;
    if (!fields.some((f) => f.name.toLowerCase() === name.toLowerCase())) append({ name, years: null });
    setDraft("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter adds a skill, it doesn't submit the whole form
    add();
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium text-slate-700">Skills</legend>
      {fields.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {fields.map((f, i) => (
            <li key={f.id} className="flex items-center gap-1 rounded-full bg-violet-50 py-1 pr-1 pl-3 text-sm text-violet-800">
              {f.name}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove ${f.name}`}
                className="flex size-7 items-center justify-center rounded-full hover:bg-violet-100"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No skills yet. Add a few so we can match you.</p>
      )}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={100}
          placeholder="Add a skill, e.g. TypeScript"
          aria-label="New skill"
          className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
        <button
          type="button"
          onClick={add}
          className="h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Add
        </button>
      </div>
      {formState.errors.skills?.message && <p className="text-sm text-rose-600">{formState.errors.skills.message}</p>}
    </fieldset>
  );
}
