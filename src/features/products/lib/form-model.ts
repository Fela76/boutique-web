import { assertPackagingQuantity } from "@/lib/domain/packaging";
import { normalizeText } from "@/lib/text/normalize-name";
import {
  barcodeCode,
  checkAmount,
  checkBarcode,
  checkExpiryDate,
  checkQuantity,
  cleanValue,
  verdictOf,
  type FieldRule,
  type MessageCodeValue,
} from "@/lib/validation";
import type {
  Packaging,
  PackagingPayload,
  Product,
  ProductPayload,
} from "../api/schemas";
import { isBlank, parseAmount, parseQuantity } from "./amounts";
import {
  EMPTY_TARIFFS,
  tariffPayload,
  validateTariffs,
  type TariffErrors,
} from "./tariffs";

/** Tout est du texte : c'est ce que tape l'utilisateur. La conversion se fait à l'envoi. */
export interface ProductFormValues {
  nom: string;
  unitId: string;
  categoryId: string | null;
  supplierId: string | null;
  /** Minimum détail et minimum gros (facultatifs, gros vide = minimum détail). */
  prixMin: string;
  prixMinGros: string;
  prixAchat: string;
  seuilAlerte: string;
  datePeremption: string;
  codeBarres: string;
  /** Photo du produit (« data:image/jpeg;base64,… » ou chemin) ; vide si aucune. */
  imageUrl: string;
}

export const EMPTY_VALUES: ProductFormValues = {
  nom: "",
  unitId: "",
  categoryId: null,
  supplierId: null,
  ...EMPTY_TARIFFS,
  prixAchat: "",
  seuilAlerte: "",
  datePeremption: "",
  codeBarres: "",
  imageUrl: "",
};

export function valuesFromProduct(product: Product): ProductFormValues {
  return {
    nom: product.nom,
    unitId: product.unite.id,
    categoryId: product.categorie?.id ?? null,
    supplierId: product.fournisseurId,
    prixMin: amountText(product.prixMin),
    prixMinGros: amountText(product.prixMinGros ?? null),
    prixAchat: product.prixAchat === undefined ? "" : String(product.prixAchat),
    seuilAlerte:
      product.seuilAlerte === 0 ? "" : String(product.seuilAlerte).replace(".", ","),
    datePeremption: product.datePeremption ?? "",
    codeBarres: product.codeBarres ?? "",
    imageUrl: product.imageUrl ?? "",
  };
}

const amountText = (value: number | null): string =>
  value === null ? "" : String(value);

/** Le code de l'erreur est aussi la clé du texte : `produits.formulaire.erreurs.<code>`. */
export type ProductFieldError =
  "nom" | "unite" | "montant" | "seuil" | "seuilEntier" | "peremption" | MessageCodeValue;

export type ProductErrors = Partial<Record<keyof ProductFormValues, ProductFieldError>>;

const NAME_RULE: FieldRule = { type: "commercial" };

/**
 * Contrôles avant l'envoi. `unitDecimal` : l'unité choisie accepte-t-elle les décimales ?
 * `initial` (modification) : un champ qu'on n'a pas touché n'est jamais refusé, même si la fiche
 * est ancienne et ne respecte pas les règles d'aujourd'hui.
 */
export function validateProduct(
  values: ProductFormValues,
  unitDecimal: boolean | undefined,
  initial?: ProductFormValues,
): ProductErrors {
  const errors: ProductErrors = {};
  const touched = (
    key: Exclude<keyof ProductFormValues, "categoryId" | "supplierId">,
  ): boolean => initial === undefined || values[key].trim() !== initial[key].trim();
  if (touched("nom")) {
    const verdict = verdictOf(NAME_RULE, values.nom);
    if (verdict !== null) errors.nom = verdict;
  }
  if (values.unitId === "") errors.unitId = "unite";
  Object.assign(errors, validateTariffs(values));
  for (const key of ["prixMin", "prixMinGros", "prixAchat"] as const) {
    const amount = parseAmount(values[key]);
    if (errors[key] === undefined && amount !== null && checkAmount(amount, 0) !== null) {
      errors[key] = checkAmount(amount, 0) ?? "montant";
    }
  }
  if (!isBlank(values.prixAchat) && parseAmount(values.prixAchat) === null) {
    errors.prixAchat = "montant";
  }
  if (!isBlank(values.seuilAlerte)) {
    const threshold = parseQuantity(values.seuilAlerte);
    if (threshold === null) errors.seuilAlerte = "seuil";
    else if (unitDecimal === false && !Number.isInteger(threshold))
      errors.seuilAlerte = "seuilEntier";
    else if (touched("seuilAlerte")) {
      const verdict = checkQuantity(threshold, "zero");
      if (verdict !== null) errors.seuilAlerte = verdict;
    }
  }
  if (!isBlank(values.datePeremption)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.datePeremption)) {
      errors.datePeremption = "peremption";
    } else if (touched("datePeremption")) {
      const verdict = checkExpiryDate(values.datePeremption);
      if (verdict !== null) errors.datePeremption = verdict;
    }
  }
  if (touched("codeBarres") && !isBlank(values.codeBarres)) {
    const verdict = barcodeCode(checkBarcode(values.codeBarres.trim()));
    if (verdict !== null) errors.codeBarres = verdict;
  }
  return errors;
}

/** Vrai quand les deux prix sont valides et que la vente est sous l'achat : avertissement, jamais blocage. */
export function sellsBelowPurchase(values: { prix: string; prixAchat: string }): boolean {
  const sale = parseAmount(values.prix);
  const purchase = parseAmount(values.prixAchat);
  return sale !== null && purchase !== null && sale < purchase;
}

const orNull = (text: string): string | null => (isBlank(text) ? null : text.trim());

/** Les champs communs à la création et à la modification. */
function sharedPayload(values: ProductFormValues): ProductPayload {
  const prixAchat = parseAmount(values.prixAchat);
  const seuil = parseQuantity(values.seuilAlerte);
  return {
    nom: cleanValue(NAME_RULE, values.nom),
    categoryId: values.categoryId,
    supplierId: values.supplierId,
    ...tariffPayload(values),
    ...(prixAchat !== null ? { prixAchat } : {}),
    seuilAlerte: seuil ?? 0,
    datePeremption: orNull(values.datePeremption),
    codeBarres: orNull(values.codeBarres),
    imageUrl: orNull(values.imageUrl),
  };
}

export function toCreatePayload(values: ProductFormValues): ProductPayload {
  return { ...sharedPayload(values), unitId: values.unitId };
}

/** L'unité n'y figure pas : elle ne change plus après la création. */
export function toUpdatePayload(
  values: ProductFormValues,
  initial?: ProductFormValues,
): ProductPayload {
  const next = sharedPayload(values);
  if (initial === undefined) return next;
  // Seuls les champs modifiés partent : une fiche ancienne n'est pas re-validée par le serveur
  // pour ce que l'utilisateur n'a pas touché.
  const before = sharedPayload(initial);
  const changed: Record<string, unknown> = {};
  for (const key of Object.keys(next) as (keyof ProductPayload)[]) {
    if (JSON.stringify(next[key]) !== JSON.stringify(before[key]))
      changed[key] = next[key];
  }
  return changed;
}

/** Un carton, un sac… pour lequel on peut donner le prix d'achat. */
export interface PurchaseBasis {
  key: string;
  nom: string;
  quantite: number;
}

export function purchaseBases(drafts: readonly PackagingDraft[]): PurchaseBasis[] {
  return drafts.flatMap((draft) => {
    const quantite = parseQuantity(draft.quantiteBase);
    return draft.nom.trim() !== "" &&
      quantite !== null &&
      isValidPackagingQuantity(quantite)
      ? [{ key: draft.key, nom: draft.nom.trim(), quantite }]
      : [];
  });
}

/** Le prix saisi, ramené à une unité de base ; un texte invalide est rendu tel quel. */
export function toUnitPrice(text: string, quantite: number): string {
  const amount = parseAmount(text);
  return amount === null || quantite <= 1 ? text : String(Math.round(amount / quantite));
}

/**
 * Quand on passe de « 1 pièce » à « 1 carton », le prix déjà enregistré est converti ;
 * un montant tapé par le commerçant reste tel quel.
 */
export function rebasePrice(
  text: string,
  saved: number | undefined,
  from: number,
  to: number,
): string {
  return saved !== undefined && parseAmount(text) === saved * from
    ? String(saved * to)
    : text;
}

// ── Conditionnements ─────────────────────────────────────────────────────────

/** Une ligne de l'éditeur. `key` ne sert qu'à React ; `id` existe si elle vient de l'API. */
export interface PackagingDraft {
  key: string;
  id?: string;
  nom: string;
  quantiteBase: string;
  prixMin: string;
  prixMinGros: string;
  codeBarres: string;
}

let nextKey = 0;
export function newDraft(partial: Partial<PackagingDraft> = {}): PackagingDraft {
  nextKey += 1;
  return {
    key: `draft-${nextKey}`,
    nom: "",
    quantiteBase: "",
    ...EMPTY_TARIFFS,
    codeBarres: "",
    ...partial,
  };
}

export function draftsFromPackagings(packagings: readonly Packaging[]): PackagingDraft[] {
  return packagings.map((packaging) =>
    newDraft({
      id: packaging.id,
      nom: packaging.nom,
      quantiteBase: String(packaging.quantiteBase),
      prixMin: amountText(packaging.prixMin),
      prixMinGros: amountText(packaging.prixMinGros ?? null),
      codeBarres: packaging.codeBarres ?? "",
    }),
  );
}

export interface PackagingErrors {
  nom?: true;
  quantite?: true;
  /** Les prix de ce conditionnement qui ne vont pas. */
  tarifs?: TariffErrors;
  doublon?: true;
}

/** Erreurs par ligne (clé = `key`). RG-21 : un nombre entier d'unités, supérieur à 1. */
export function validatePackagings(
  drafts: readonly PackagingDraft[],
): Record<string, PackagingErrors> {
  const errors: Record<string, PackagingErrors> = {};
  const seen = new Set<string>();
  for (const draft of drafts) {
    const row: PackagingErrors = {};
    const name = normalizeText(draft.nom);
    if (name === "" || verdictOf({ type: "unit" }, draft.nom) !== null) row.nom = true;
    else if (seen.has(name)) row.doublon = true;
    seen.add(name);
    const quantity = parseQuantity(draft.quantiteBase);
    if (quantity === null || !isValidPackagingQuantity(quantity)) row.quantite = true;
    const tarifs = validateTariffs(draft);
    if (Object.keys(tarifs).length > 0) row.tarifs = tarifs;
    if (Object.keys(row).length > 0) errors[draft.key] = row;
  }
  return errors;
}

function isValidPackagingQuantity(quantity: number): boolean {
  try {
    assertPackagingQuantity(quantity);
    return true;
  } catch {
    return false;
  }
}

/** Les lignes valides, prêtes pour `PUT`. À n'appeler qu'après `validatePackagings`. */
export function toPackagingPayloads(
  drafts: readonly PackagingDraft[],
): PackagingPayload[] {
  return drafts.map((draft) => ({
    ...(draft.id !== undefined ? { id: draft.id } : {}),
    nom: cleanValue({ type: "unit" }, draft.nom),
    quantiteBase: parseQuantity(draft.quantiteBase) ?? 0,
    ...tariffPayload(draft),
    prixVente: null,
    codeBarres: orNull(draft.codeBarres),
  }));
}
