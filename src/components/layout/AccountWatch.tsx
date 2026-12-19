"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { keys } from "@/lib/api/query-keys";

/** Toutes les 15 secondes, on redemande « qui suis-je ? » : un compte désactivé est repéré vite. */
const CHECK_EVERY_MS = 15_000;

export function AccountWatch({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "hidden" || !navigator.onLine) return;
      void queryClient.invalidateQueries({ queryKey: keys.auth.me() });
    }, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [enabled, queryClient]);
  return null;
}
