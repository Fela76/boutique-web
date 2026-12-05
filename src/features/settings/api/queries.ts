"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { boutiqueSchema, deviceSchema, type Boutique, type Device } from "./schemas";

export function useBoutique(enabled: boolean): UseQueryResult<Boutique> {
  return useQuery({
    queryKey: keys.boutique.settings(),
    queryFn: () => api.get("/boutique", boutiqueSchema),
    enabled,
  });
}

/** `PATCH /boutique` : ici, seulement le plafond de remise. */
export function useUpdateDiscountCeiling(): UseMutationResult<Boutique, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plafondRemisePct: number) =>
      api.patch("/boutique", { plafondRemisePct }, boutiqueSchema),
    onSuccess: (boutique) => {
      queryClient.setQueryData(keys.boutique.settings(), boutique);
    },
  });
}

export function useDevices(enabled: boolean): UseQueryResult<Device[]> {
  return useQuery({
    queryKey: keys.devices.all,
    queryFn: () => api.get("/devices", z.array(deviceSchema)),
    enabled,
  });
}

/** `PATCH /devices/:id` : révoquer (`actif: false`) ou réactiver un appareil. */
export function useSetDeviceActive(): UseMutationResult<
  Device,
  Error,
  { id: string; actif: boolean }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, actif }) => api.patch(`/devices/${id}`, { actif }, deviceSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.devices.all }),
  });
}
