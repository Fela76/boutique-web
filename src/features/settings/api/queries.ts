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
import { deleteRecord } from "@/lib/api/delete-record";
import { keys } from "@/lib/api/query-keys";
import { sessionUserSchema, type SessionUser } from "@/lib/auth/session-user";
import {
  boutiqueSchema,
  deviceSchema,
  mySessionSchema,
  type Boutique,
  type Device,
  type MySession,
} from "./schemas";

/** La fiche de la boutique. Sans réseau, la dernière copie lue est servie (`lib/offline/read-cache`). */
export function useBoutique(enabled: boolean): UseQueryResult<Boutique> {
  return useQuery({
    queryKey: keys.boutique.settings(),
    queryFn: () => api.get("/boutique", boutiqueSchema),
    enabled,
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

/** `DELETE /devices/:id` : supprimer un appareil sans historique (administrateur). */
export function useDeleteDevice(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => deleteRecord("device", id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.devices.all }),
        queryClient.invalidateQueries({ queryKey: keys.auth.sessions() }),
      ]),
  });
}

/** `PATCH /devices/:id` : renommer un appareil (« Téléphone de Mariam » → « Caisse du fond »). */
export function useRenameDevice(): UseMutationResult<
  Device,
  Error,
  { id: string; nom: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, nom }) => api.patch(`/devices/${id}`, { nom }, deviceSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.devices.all }),
  });
}

/** Mes appareils connectés : le mien est marqué « cet appareil ». */
export function useMySessions(): UseQueryResult<MySession[]> {
  return useQuery({
    queryKey: keys.auth.sessions(),
    queryFn: () => api.get("/auth/me/appareils", z.array(mySessionSchema)),
  });
}

/** `DELETE /auth/me/appareils` : fermer toutes mes autres connexions, garder celle-ci. */
export function useSignOutOthers(): UseMutationResult<void, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete("/auth/me/appareils"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.auth.sessions() }),
  });
}

/** Ce que l'écran garde de la boutique après un enregistrement. */
function useBoutiqueRefresh(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.boutique.settings() }),
      queryClient.invalidateQueries({ queryKey: keys.boutique.current() }),
    ]);
  };
}

/** `PATCH /boutique` : les champs envoyés seulement ; une chaîne vide efface une valeur facultative. */
export function useUpdateBoutique(): UseMutationResult<
  Boutique,
  Error,
  Record<string, unknown>
> {
  const refresh = useBoutiqueRefresh();
  return useMutation({
    mutationFn: (changes) => api.patch("/boutique", changes, boutiqueSchema),
    onSuccess: refresh,
  });
}

/** `PUT /boutique/logo` (image déjà recadrée et compressée) ; `null` retire le logo. */
export function useSetLogo(): UseMutationResult<Boutique | null, Error, string | null> {
  const refresh = useBoutiqueRefresh();
  return useMutation({
    mutationFn: async (image) => {
      if (image === null) {
        await api.delete("/boutique/logo");
        return null;
      }
      return api.put("/boutique/logo", { image }, boutiqueSchema);
    },
    onSuccess: refresh,
  });
}

function useMeRefresh(): (user: SessionUser) => void {
  const queryClient = useQueryClient();
  return (user) => {
    queryClient.setQueryData(keys.auth.me(), user);
  };
}

/** `PATCH /auth/me` : nom, téléphone, photo (`null` retire la photo). */
export function useUpdateProfile(): UseMutationResult<
  SessionUser,
  Error,
  { nom?: string; telephone?: string; photo?: string | null }
> {
  const store = useMeRefresh();
  return useMutation({
    mutationFn: (changes) => api.patch("/auth/me", changes, sessionUserSchema),
    onSuccess: store,
  });
}

/** `POST /auth/me/identifiant` : le mot de passe actuel est exigé. */
export function useChangeIdentifiant(): UseMutationResult<
  SessionUser,
  Error,
  { identifiant: string; motDePasse: string }
> {
  const store = useMeRefresh();
  return useMutation({
    mutationFn: (body) => api.post("/auth/me/identifiant", body, sessionUserSchema),
    onSuccess: store,
  });
}
