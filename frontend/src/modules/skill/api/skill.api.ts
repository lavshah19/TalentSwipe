"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api-client";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { ApiSuccess } from "@/modules/auth/types";

export interface Skill {
  id: string;
  name: string;
  slug: string;
}

export const skillApi = {
  search: (q: string) =>
    http.get<ApiSuccess<{ skills: Skill[] }>>("/api/skills", { params: { q } }).then((r) => r.data.data.skills),
};

// Autocomplete suggestions for what's typed (debounced; nothing for an empty box).
export function useSkillSuggestions(typed: string) {
  const q = useDebouncedValue(typed.trim());
  return useQuery({
    queryKey: ["skills", "search", q.toLowerCase()],
    queryFn: () => skillApi.search(q),
    enabled: q.length > 0,
    staleTime: 5 * 60_000, // the skill list barely changes
    placeholderData: keepPreviousData, // no flicker between keystrokes
  });
}
