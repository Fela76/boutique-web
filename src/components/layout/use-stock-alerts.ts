"use client";

import { useQuery } from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { can } from "@/lib/auth/permissions";
import type { NavUser } from "@/config/navigation";

const alertsSchema = z.object({ aCommander: z.number() });

/** Nombre de produits à commander, pour la pastille du menu (0 si inconnu). */
export function useStockAlerts(user: NavUser): number {
  const alerts = useQuery({
    // Clé à part : l'écran Stock lit la même adresse avec tous ses champs.
    queryKey: keys.stock.alerts(),
    queryFn: () => api.get("/stock/summary", alertsSchema),
    enabled: can(user, "stock.read"),
  });
  return alerts.data?.aCommander ?? 0;
}
