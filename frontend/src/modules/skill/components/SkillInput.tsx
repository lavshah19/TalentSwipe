"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { useSkillSuggestions } from "../api/skill.api";

// A text box that suggests known skills as you type (the browser's own <datalist> dropdown) and
// hands the name to `onAdd` on Enter or the Add button. Unknown names are fine: the API creates them.
export function SkillInput({ onAdd, placeholder = "Add a skill, e.g. TypeScript" }: { onAdd: (name: string) => void; placeholder?: string }) {
  const [typed, setTyped] = useState("");
  const listId = useId();
  const { data: suggestions = [] } = useSkillSuggestions(typed);

  function add() {
    const name = typed.trim();
    if (!name) return;
    onAdd(name);
    setTyped("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter adds the skill, it doesn't submit the surrounding form
    add();
  }

  return (
    <div className="flex gap-2">
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={onKeyDown}
        list={listId}
        maxLength={100}
        autoComplete="off"
        placeholder={placeholder}
        aria-label="New skill"
        className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
      />
      <datalist id={listId}>
        {suggestions.map((s) => (
          <option key={s.id} value={s.name} />
        ))}
      </datalist>
      <button
        type="button"
        onClick={add}
        className="h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50"
      >
        Add
      </button>
    </div>
  );
}
