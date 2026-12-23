"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { SkillInput } from "@/modules/skill/components/SkillInput";
import type { ReviewValues } from "../schema/review.schema";

// The skills as removable chips, plus a box to add more (with autocomplete).
export function SkillChips() {
  const { control, formState } = useFormContext<ReviewValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "skills" });
  function add(name: string) {
    if (!fields.some((f) => f.name.toLowerCase() === name.toLowerCase())) append({ name, years: null });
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
      <SkillInput onAdd={add} />
      {formState.errors.skills?.message && <p className="text-sm text-rose-600">{formState.errors.skills.message}</p>}
    </fieldset>
  );
}
