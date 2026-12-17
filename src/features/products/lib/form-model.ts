import { assertPackagingQuantity } from "@/lib/domain/packaging";
import { normalizeText } from "@/lib/text/normalize-name";
import type {
  Packaging,
  PackagingPayload,
  Product,
  ProductPayload,
} from "../api/schemas";
import { isBlank, parseAmount, parseQuantity } from "./amounts";

/** Tout est du texte : c'est ce que tape l'utilisateur. La conversion se fait à l'envoi. */
export interface ProductFormValues {
  nom: string;
  unitId: string;
  categoryId: string | null;
  supplierId: string | null;
  prixVente: string;
  prixMin: string;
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
  prixVente: "",
  prixMin: "",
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
    prixVente: amountText(product.prixVente),
    prixMin: amountText(product.prixMin),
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

/** Vrai si les deux montants sont donnés et que le minimum dépasse le prix de vente. */
function minimumAbovePrice(prixVente: string, prixMin: string): boolean {
  const sale = parseAmount(prixVente);
  const min = parseAmount(prixMin);
  return sale !== null && min !== null && min > sale;
}

/** Le code de l'erreur est aussi la clé du texte : `produits.formulaire.erreurs.<code>`. */
export type ProductFieldError =
  "nom" | "unite" | "montant" | "minimum" | "seuil" | "seuilEntier" | "peremption";

export type ProductErrors = Partial<Record<keyof ProductFormValues, ProductFieldError>>;

/** Contrôles avant l'envoi. `unitDecimal` : l'unité choisie accepte-t-elle les décimales ? */
export function validateProduct(
  values: ProductFormValues,
  unitDecimal: boolean | undefined,
): ProductErrors {
  const errors: ProductErrors = {};
  if (values.nom.trim().length < 2) errors.nom = "nom";
  if (values.unitId === "") errors.unitId = "unite";
  if (!isBlank(values.prixVente) && parseAmount(values.prixVente) === null) {
    errors.prixVente = "montant";
  }
  if (!isBlank(values.prixMin) && parseAmount(values.prixMin) === null) {
    errors.prixMin = "montant";
  } else if (minimumAbovePrice(values.prixVente, values.prixMin)) {
    errors.prixMin = "minimum";
  }
  if (!isBlank(values.prixAchat) && parseAmount(values.prixAchat) === null) {
    errors.prixAchat = "montant";
  }
  if (!isBlank(values.seuilAlerte)) {
    const threshold = parseQuantity(values.seuilAlerte);
    if (threshold === null) errors.seuilAlerte = "seuil";
    else if (unitDecimal === false && !Number.isInteger(threshold))
      errors.seuilAlerte = "seuilEntier";
  }
  if (
    !isBlank(values.datePeremption) &&
    !/^\d{4}-\d{2}-\d{2}$/.test(values.datePeremption)
  ) {
    errors.datePeremption = "peremption";
  }
  return errors;
}

/** Vrai quand les deux prix sont valides et que la vente est sous l'achat : avertissement, jamais blocage. */
export function sellsBelowPurchase(
  values: Pick<ProductFormValues, "prixVente" | "prixAchat">,
): boolean {
  const sale = parseAmount(values.prixVente);
  const purchase = parseAmount(values.prixAchat);
  return sale !== null && purchase !== null && sale < purchase;
}

const orNull = (text: string): string | null => (isBlank(text) ? null : text.trim());

/** Les champs communs à la création et à la modification. */
function sharedPayload(values: ProductFormValues): ProductPayload {
  const prixVente = parseAmount(values.prixVente);
  const prixAchat = parseAmount(values.prixAchat);
  const seuil = parseQuantity(values.seuilAlerte);
  return {
    nom: values.nom.trim(),
    categoryId: values.categoryId,
    supplierId: values.supplierId,
    prixVente,
    prixMin: parseAmount(values.prixMin),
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
export function toUpdatePayload(values: ProductFormValues): ProductPayload {
  return sharedPayload(values);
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
  prixVente: string;
  prixMin: string;
  codeBarres: string;
}

let nextKey = 0;
export function newDraft(partial: Partial<PackagingDraft> = {}): PackagingDraft {
  nextKey += 1;
  return {
    key: `draft-${nextKey}`,
    nom: "",
    quantiteBase: "",
    prixVente: "",
    prixMin: "",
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
      prixVente: amountText(packaging.prixVente),
      prixMin: amountText(packaging.prixMin),
      codeBarres: packaging.codeBarres ?? "",
    }),
  );
}

export interface PackagingErrors {
  nom?: true;
  quantite?: true;
  prix?: true;
  minimum?: "montant" | "minimum";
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
    if (name === "") row.nom = true;
    else if (seen.has(name)) row.doublon = true;
    seen.add(name);
    const quantity = parseQuantity(draft.quantiteBase);
    if (quantity === null || !isValidPackagingQuantity(quantity)) row.quantite = true;
    if (!isBlank(draft.prixVente) && parseAmount(draft.prixVente) === null)
      row.prix = true;
    if (!isBlank(draft.prixMin) && parseAmount(draft.prixMin) === null)
      row.minimum = "montant";
    else if (minimumAbovePrice(draft.prixVente, draft.prixMin)) row.minimum = "minimum";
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
    nom: draft.nom.trim(),
    quantiteBase: parseQuantity(draft.quantiteBase) ?? 0,
    prixVente: parseAmount(draft.prixVente),
    prixMin: parseAmount(draft.prixMin),
    codeBarres: orNull(draft.codeBarres),
  }));
}
