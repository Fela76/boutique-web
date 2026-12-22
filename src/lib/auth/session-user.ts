import * as z from "zod";
import { PERMISSION_KEYS } from "./permissions";

/** Utilisateur connecté, tel que renvoyé par `/auth/me` et la connexion. */
export const sessionUserSchema = z.object({
  id: z.string(),
  nom: z.string(),
  // Absents d'une session gardée avant les réglages : facultatifs.
  identifiant: z.string().optional(),
  telephone: z.string().nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  role: z.enum(["ADMIN", "VENDEUR"]),
  boutiqueId: z.string(),
  deviceId: z.string().nullable(),
  // Code de l'appareil (A1, A2…) : préfixe des numéros de reçu. Absent des sessions gardées avant.
  deviceCode: z.string().nullable().optional(),
  mustChangePassword: z.boolean(),
  // Une permission inconnue (API plus récente que le web) est ignorée plutôt
  // que de faire échouer toute la session.
  permissions: z
    .array(z.string())
    .transform((list) =>
      list.filter((p): p is (typeof PERMISSION_KEYS)[number] =>
        (PERMISSION_KEYS as readonly string[]).includes(p),
      ),
    ),
});

export type SessionUser = z.infer<typeof sessionUserSchema>;

/** Réponse de l'API à la connexion et au renouvellement (lue côté serveur). */
export const authTokensSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string().min(1),
    accessTokenExpiresIn: z.number().int().positive(),
    refreshToken: z.string().min(1),
    refreshTokenExpiresAt: z.string(),
    user: sessionUserSchema,
  }),
});

export type AuthTokens = z.infer<typeof authTokensSchema>["data"];
