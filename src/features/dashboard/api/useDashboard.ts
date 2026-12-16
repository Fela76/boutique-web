"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { getDb } from "@/lib/offline/db";
import {
  loadOfflineDashboard,
  saveDashboard,
  type DayDashboard,
} from "../lib/offline-dashboard";
import { dashboardSchema } from "./schemas";

/**
 * Les chiffres du jour, relus chaque minute tant que l'accueil est ouvert.
 * Sans réseau : les derniers reçus, complétés par les ventes de l'appareil.
 */
export function useDashboard(userId: string | undefined): UseQueryResult<DayDashboard> {
  return useQuery({
    queryKey: keys.reports.dashboard(),
    queryFn: async (): Promise<DayDashboard> => {
      const id = userId ?? "";
      try {
        const data = await api.get("/reports/dashboard", dashboardSchema);
        await saveDashboard(getDb(), id, data).catch(() => undefined);
        return data;
      } catch (error) {
        if (!isOfflineError(error)) throw error;
        const local = await loadOfflineDashboard(getDb(), id).catch(() => null);
        if (local === null) throw error;
        return local;
      }
    },
    enabled: userId !== undefined,
    refetchInterval: 60_000,
  });
}
