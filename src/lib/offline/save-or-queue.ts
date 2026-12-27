import { ApiError, isApiError } from "@/lib/api/errors";
import { normalizeText } from "@/lib/text/normalize-name";
import { applyCatalogEffect } from "./catalog-effects";
import { getDb, type OperationType } from "./db";
import { resetCatalogIndex } from "./local-catalog";
import { hasWaiting, queueOperation, type Author, type Operation } from "./send-or-queue";

/**
 * Le serveur a accepté : la fiche entre aussi dans la copie de l'appareil, tout de suite. Sans cela,
 * la vente (qui lit cette copie) ne verrait un produit créé ou modifié qu'à la prochaine mise à jour.
 * Un échec ici ne gêne pas : la mise à jour suivante apportera la fiche.
 */
async function rememberOnDevice(operation: () => Operation | null): Promise<void> {
  try {
    const op = operation();
    if (op === null) return;
    await applyCatalogEffect(getDb(), op);
    resetCatalogIndex();
  } catch {
    // Pas de stockage sur cet appareil : la fiche viendra avec la prochaine mise à jour.
  }
}

/**
 * Créer ou modifier une fiche (produit, client, fournisseur, catégorie, unité) : par sa route
 * habituelle quand le serveur répond ; sinon dans la file, avec l'effet appliqué sur l'appareil.
 * Les créations portent l'identifiant de l'appareil, donc une réponse perdue ne crée pas de double.
 */
export async function saveOrQueue<T>(options: {
  author: Author | undefined;
  /** L'opération à mettre en file ; `null` : il n'y a rien à changer. */
  operation: () => Operation | null;
  direct: () => Promise<T>;
  /** Ce que l'écran reçoit quand l'opération attend. */
  local: () => T;
  /** Contrôles faits sur l'appareil avant de mettre en file (nom ou code déjà pris). */
  check?: () => Promise<void>;
}): Promise<T> {
  // Ce qui attend déjà part d'abord : une modification ne double pas sa création.
  if (!(await hasWaiting())) {
    try {
      const result = await options.direct();
      await rememberOnDevice(options.operation);
      return result;
    } catch (error) {
      if (!isApiError(error) || (error.status !== 0 && error.status < 500)) throw error;
    }
  }
  await options.check?.();
  const op = options.operation();
  if (op !== null) await queueOperation(op, options.author);
  return options.local();
}

type Fields = Readonly<Record<string, unknown>>;

/**
 * Une modification à mettre en file : seulement les champs qui ont changé, avec ce que l'appareil
 * voyait avant (`avant`), pour que le serveur sache si un autre téléphone est passé entre-temps.
 */
export function updateOperation(
  type: OperationType,
  entityId: string,
  payload: object,
  before: object | undefined,
): Operation | null {
  if (before === undefined) return { type, entityId, payload };
  const old = before as Fields;
  const changes: Record<string, unknown> = {};
  const avant: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(payload)) {
    if (value === undefined || (value ?? null) === (old[field] ?? null)) continue;
    changes[field] = value;
    if (field !== "imageUrl") avant[field] = old[field] ?? null;
  }
  return Object.keys(changes).length === 0
    ? null
    : { type, entityId, payload: { ...changes, avant } };
}

function conflict(code: string, message: string): ApiError {
  return new ApiError({ status: 409, code, message });
}

/** Le nom d'une catégorie ou d'une unité est-il libre, sur cet appareil ? */
export async function assertNameFree(
  table: "categories" | "units",
  nom: string | undefined,
  ownId?: string,
): Promise<void> {
  if (nom === undefined) return;
  const wanted = normalizeText(nom);
  const rows = await getDb()[table].toArray();
  const taken = rows.find((row) => row.id !== ownId && normalizeText(row.nom) === wanted);
  if (taken !== undefined)
    throw conflict("NAME_ALREADY_USED", `« ${taken.nom} » existe déjà.`);
}

/** Le code-barres est-il libre, parmi les produits de l'appareil ? */
export async function assertBarcodeFree(
  code: string | null | undefined,
  ownId?: string,
): Promise<void> {
  if (code === null || code === undefined || code === "") return;
  const owner = await getDb()
    .products.where("codeBarres")
    .equals(code)
    .filter((row) => row.actif && row.id !== ownId)
    .first();
  if (owner !== undefined)
    throw conflict(
      "BARCODE_ALREADY_USED",
      `Ce code-barres est déjà utilisé par « ${owner.nom} ».`,
    );
}
