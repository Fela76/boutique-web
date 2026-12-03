"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { dashboardSchema, type Dashboard } from "./schemas";

/** Les chiffres du jour, relus chaque minute tant que l'accueil est ouvert. */
export function useDashboard(enabled: boolean): UseQueryResult<Dashboard> {
  return useQuery({
    queryKey: keys.reports.dashboard(),
    queryFn: () => api.get("/reports/dashboard", dashboardSchema),
    enabled,
    refetchInterval: 60_000,
  });
}
