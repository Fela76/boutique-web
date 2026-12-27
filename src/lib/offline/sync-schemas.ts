import * as z from "zod";

/** `POST /sync/push` : le résultat de chaque opération, dans l'ordre de l'envoi. */
export const pushResponseSchema = z.object({
  resultats: z.array(
    z.object({
      opId: z.string(),
      statut: z.enum(["APPLIQUEE", "A_VERIFIER", "REJETEE", "EN_ATTENTE"]),
      erreur: z.string().nullable(),
      code: z.string().nullable(),
      // Pour une vente : son numéro de reçu définitif (peut différer de celui de l'appareil s'il était pris).
      numero: z.string().nullable().optional(),
    }),
  ),
});
export type PushResponse = z.infer<typeof pushResponseSchema>;

/** `GET /sync/pull` : ce qui a changé depuis le curseur. */
export const pullSchema = z.object({
  cursor: z.string(),
  hasMore: z.boolean(),
  // L'appareil de la session : code des reçus et dernier numéro connu du serveur (compteur local).
  appareil: z
    .object({
      id: z.string(),
      code: z.string(),
      nom: z.string(),
      dernierNumero: z.number(),
    })
    .nullable()
    .optional(),
  boutique: z.object({
    nom: z.string(),
    /** Profil de départ : décide si les suggestions de noms s’affichent, même hors ligne. */
    profil: z.enum(["GENERAL", "ELECTRONIQUE"]).optional(),
    adresse: z.string().nullable(),
    telephone: z.string().nullable(),
    plafondRemisePct: z.number(),
    // Réglages de la boutique copiés sur l'appareil (reçu, moyens de paiement) : jamais le logo.
    slogan: z.string().nullable().optional(),
    quartier: z.string().nullable().optional(),
    ville: z.string().nullable().optional(),
    telephone2: z.string().nullable().optional(),
    whatsapp: z.string().nullable().optional(),
    rccm: z.string().nullable().optional(),
    nif: z.string().nullable().optional(),
    recuAfficheLogo: z.boolean().optional(),
    recuAfficheAdresse: z.boolean().optional(),
    recuAfficheTelephones: z.boolean().optional(),
    recuAfficheLegal: z.boolean().optional(),
    recuAfficheQr: z.boolean().optional(),
    recuLargeurMm: z.number().optional(),
    messageRecu: z.string().nullable().optional(),
    moyensPaiement: z.array(z.enum(["ESPECES", "ORANGE_MONEY", "MTN_MOMO"])).optional(),
    numeroMarchand: z.string().nullable().optional(),
  }),
  produits: z.array(
    z.object({
      id: z.string(),
      nom: z.string(),
      categoryId: z.string().nullable(),
      unitId: z.string(),
      supplierId: z.string().nullable(),
      prixVente: z.number().nullable(),
      prixMin: z.number().nullable().default(null),
      prixMinGros: z.number().nullable().default(null),
      // Absents pour un vendeur : on ne copie jamais ce que l'API ne lui a pas donné (SYN-04).
      prixAchat: z.number().optional(),
      coutRevient: z.number().optional(),
      seuilAlerte: z.number(),
      codeBarres: z.string().nullable(),
      imageUrl: z.string().nullable().optional(),
      createdAt: z.string().optional(),
      actif: z.boolean(),
    }),
  ),
  conditionnements: z.array(
    z.object({
      id: z.string(),
      productId: z.string(),
      nom: z.string(),
      quantiteBase: z.number(),
      prixVente: z.number().nullable(),
      prixMin: z.number().nullable().default(null),
      prixMinGros: z.number().nullable().default(null),
      codeBarres: z.string().nullable(),
      actif: z.boolean(),
    }),
  ),
  categories: z.array(z.object({ id: z.string(), nom: z.string(), actif: z.boolean() })),
  unites: z.array(
    z.object({
      id: z.string(),
      nom: z.string(),
      decimale: z.boolean(),
      actif: z.boolean(),
      ordre: z.number().optional(),
    }),
  ),
  clients: z.array(
    z.object({
      id: z.string(),
      nom: z.string(),
      telephone: z.string().nullable(),
      actif: z.boolean(),
    }),
  ),
  stocks: z.array(z.object({ productId: z.string(), quantite: z.number() })),
  /** Fiches supprimées par l'administrateur : à retirer de la copie de l'appareil. */
  supprimes: z
    .array(
      z.object({ entity: z.enum(["product", "category", "customer"]), id: z.string() }),
    )
    .default([]),
});
export type Pull = z.infer<typeof pullSchema>;
