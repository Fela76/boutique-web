"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { saveBoutiqueBrand } from "@/lib/brand/boutique-brand";
import { useShopSettings } from "@/lib/offline/use-shop-settings";
import type { ReceiptShop } from "../lib/receipt";

const boutiqueSchema = z.object({
  nom: z.string(),
  slogan: z.string().nullable(),
  adresse: z.string().nullable(),
  quartier: z.string().nullable(),
  ville: z.string().nullable(),
  telephone: z.string().nullable(),
  telephone2: z.string().nullable(),
  whatsapp: z.string().nullable(),
  rccm: z.string().nullable(),
  nif: z.string().nullable(),
  logoUrl: z.string().nullable(),
  messageRecu: z.string().nullable(),
  numeroMarchand: z.string().nullable(),
  recuLargeurMm: z.number(),
  recuAfficheLogo: z.boolean(),
  recuAfficheAdresse: z.boolean(),
  recuAfficheTelephones: z.boolean(),
  recuAfficheLegal: z.boolean(),
  recuAfficheQr: z.boolean(),
});

export type BoutiqueInfo = ReceiptShop & { nom: string };

/**
 * La boutique pour le reçu et le menu : nom, adresse, logo et réglages du reçu. En ligne, c'est
 * `GET /boutique` ; sans réseau, la copie lue plus tôt, puis les réglages gardés sur l'appareil
 * au dernier pull (sans logo). Le reçu s'imprime toujours.
 */
export function useBoutiqueInfo(): BoutiqueInfo | undefined {
  const remote = useQuery({
    queryKey: keys.boutique.current(),
    queryFn: () => api.get("/boutique", boutiqueSchema),
    staleTime: 10 * 60 * 1000,
    retry: false,
  }).data;
  const local = useShopSettings();
  useEffect(() => {
    if (remote !== undefined)
      saveBoutiqueBrand({ nom: remote.nom, logoUrl: remote.logoUrl });
  }, [remote]);
  if (remote !== undefined) {
    return {
      ...remote,
      largeurMm: remote.recuLargeurMm,
      affiche: {
        logo: remote.recuAfficheLogo,
        adresse: remote.recuAfficheAdresse,
        telephones: remote.recuAfficheTelephones,
        legal: remote.recuAfficheLegal,
        qr: remote.recuAfficheQr,
      },
    };
  }
  if (local === undefined) return undefined;
  return {
    ...local,
    logoUrl: null,
    largeurMm: local.recuLargeurMm ?? 80,
    affiche: {
      logo: local.recuAfficheLogo ?? true,
      adresse: local.recuAfficheAdresse ?? true,
      telephones: local.recuAfficheTelephones ?? true,
      legal: local.recuAfficheLegal ?? false,
      qr: local.recuAfficheQr ?? true,
    },
  };
}
