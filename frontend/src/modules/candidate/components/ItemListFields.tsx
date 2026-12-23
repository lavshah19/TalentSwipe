"use client";

import { get, useFieldArray, useFormContext, type Path } from "react-hook-form";
import { FormField, TextAreaField } from "@/components/ui/FormField";
import type { ReviewValues } from "../schema/review.schema";

type ListName = "experiences" | "educations";

export interface ItemField {
  key: string;
  label: string;
  type?: "text" | "month" | "textarea";
  hint?: string;
}

interface ItemListFieldsProps {
  name: ListName;
  title: string;
  itemTitle: (index: number) => string;
  fields: ItemField[];
  empty: ReviewValues[ListName][number];
  addLabel: string;
}

// An editable list of cards (work experience, education): edit, remove, add.
export function ItemListFields({ name, title, itemTitle, fields, empty, addLabel }: ItemListFieldsProps) {
  const { control, register, formState } = useFormContext<ReviewValues>();
  const list = useFieldArray({ control, name });

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium text-slate-700">{title}</legend>
      {list.fields.map((item, i) => (
        <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-semibold text-slate-900">{itemTitle(i)}</p>
            <button
              type="button"
              onClick={() => list.remove(i)}
              className="h-9 shrink-0 rounded-lg px-3 text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              Remove
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => {
              const path = `${name}.${i}.${f.key}` as Path<ReviewValues>;
              const props = {
                label: f.label,
                hint: f.hint,
                error: (get(formState.errors, path) as { message?: string } | undefined)?.message,
                ...register(path),
              };
              return f.type === "textarea" ? (
                <div key={f.key} className="sm:col-span-2">
                  <TextAreaField {...props} />
                </div>
              ) : (
                <FormField key={f.key} type={f.type ?? "text"} {...props} />
              );
            })}
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => list.append(empty as never)}
        className="h-11 rounded-lg border border-dashed border-slate-300 font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700"
      >
        + {addLabel}
      </button>
    </fieldset>
  );
}
