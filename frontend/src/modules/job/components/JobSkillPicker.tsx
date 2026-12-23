"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { SkillInput } from "@/modules/skill/components/SkillInput";
import type { JobValues } from "../schema/job.schema";

// Skill chips with autocomplete. Tapping a chip's label flips it between "Required" (must have:
// drives matching and the score) and "Nice to have".
export function JobSkillPicker() {
  const { control, formState, watch } = useFormContext<JobValues>();
  const { fields, append, remove, update } = useFieldArray({ control, name: "skills" });
  const skills = watch("skills");

  function add(name: string) {
    if (skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    append({ name, isRequired: true, minYears: null });
  }

  const error = formState.errors.skills?.message ?? formState.errors.skills?.root?.message;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium text-slate-700">Skills</legend>
      <p className="text-sm text-slate-500">
        Required skills decide who sees this job. Tap a skill to switch between required and nice to have.
      </p>
      {fields.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {fields.map((f, i) => {
            const required = skills[i]?.isRequired ?? f.isRequired;
            return (
              <li
                key={f.id}
                className={`flex items-center rounded-full text-sm ${required ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-700"}`}
              >
                <button
                  type="button"
                  aria-pressed={required}
                  onClick={() => update(i, { ...skills[i], isRequired: !required })}
                  className="flex min-h-9 items-center gap-1.5 rounded-full py-1 pl-3"
                >
                  {f.name}
                  <span className={`text-xs ${required ? "text-violet-100" : "text-slate-500"}`}>
                    {required ? "Required" : "Nice to have"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  aria-label={`Remove ${f.name}`}
                  className="flex size-9 items-center justify-center rounded-full"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <SkillInput onAdd={add} placeholder="Add a skill, e.g. React" />
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
