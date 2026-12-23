"use client";

import { useEffect, useState } from "react";

// `value`, but only after it stopped changing for `ms` (for search-as-you-type).
export function useDebouncedValue<T>(value: T, ms = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
