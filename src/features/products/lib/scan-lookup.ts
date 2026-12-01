import { isOfflineError } from "@/lib/api/errors";

/** Ce que donne la lecture d'un code-barres. */
export type LookupResult =
  | {
      kind: "found";
      productId: string;
      /** Renseigné quand le code est celui d'un carton, d'un pack… */
      packagingName: string | null;
    }
  | { kind: "notFound"; code: string; offline: boolean }
  | { kind: "error"; code: string };

export interface Hit {
  productId: string;
  packagingName: string | null;
}

export interface LookupDeps {
  /** La copie du catalogue sur l'appareil. `null` : pas de copie, ou code inconnu. */
  findLocal(code: string): Promise<Hit | null>;
  /** Le serveur. `null` : code inconnu. Lève une erreur si le serveur est injoignable. */
  findOnServer(code: string): Promise<Hit | null>;
}

/**
 * Cherche le produit d'un code scanné : d'abord sur l'appareil (instantané,
 * marche sans réseau), puis, seulement si rien n'y est, sur le serveur : un
 * produit créé il y a quelques secondes n'est pas encore dans la copie.
 */
export async function lookupProductByCode(
  rawCode: string,
  deps: LookupDeps,
): Promise<LookupResult> {
  const code = rawCode.trim();
  if (code === "") return { kind: "notFound", code, offline: false };

  const local = await deps.findLocal(code);
  if (local !== null) return { kind: "found", ...local };

  try {
    const remote = await deps.findOnServer(code);
    return remote === null
      ? { kind: "notFound", code, offline: false }
      : { kind: "found", ...remote };
  } catch (error) {
    // Pas de réseau et pas dans la copie : on le dit, ce n'est pas un « produit inexistant » prouvé.
    return isOfflineError(error)
      ? { kind: "notFound", code, offline: true }
      : { kind: "error", code };
  }
}

/** La clé du texte (`scan.<clé>`) qui explique un échec de lecture. */
export function scanMessageKey(
  failure: Exclude<LookupResult, { kind: "found" }>,
): "introuvable" | "introuvableHorsLigne" | "erreur" {
  if (failure.kind === "error") return "erreur";
  return failure.offline ? "introuvableHorsLigne" : "introuvable";
}
