"use client";

import { useEffect, useState } from "react";

/** La valeur suit `value` avec `delayMs` de retard : évite un appel d'API à chaque frappe. */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
