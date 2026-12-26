import type { QuickCreatePayload } from "@/lib/quick-add/schemas";
import { barcodeCode, checkBarcode, cleanValue, verdictOf } from "@/lib/validation";
import { isBlank, parseAmount, parseQuantity } from "./amounts";

/** Ce que la personne a tapé sur l'écran « Ajouter un produit ». */
export interface QuickValues {
  nom: string;
  imageUrl: string;
  quantite: string;
  unitId: string;
  prixVente: string;
  prixAchat: string;
  seuilAlerte: string;
  categoryId: string | null;
  codeBarres: string;
}

export const EMPTY_QUICK: QuickValues = {
  nom: "",
  imageUrl: "",
  quantite: "",
  unitId: "",
  prixVente: "",
  prixAchat: "",
  seuilAlerte: "",
  categoryId: null,
  codeBarres: "",
};

export type QuickErrors = Partial<
  Record<
    | "nom"
    | "quantite"
    | "unitId"
    | "prixVente"
    | "prixAchat"
    | "seuilAlerte"
    | "codeBarres",
    string
  >
>;

/** Les contrôles faits sur l'appareil, avant l'envoi ; chaque code a son texte dans fr.json. */
export function validateQuick(values: QuickValues, decimal: boolean): QuickErrors {
  const errors: QuickErrors = {};
  const nameVerdict = verdictOf({ type: "commercial" }, values.nom);
  if (nameVerdict !== null) errors.nom = nameVerdict;
  if (!isBlank(values.codeBarres)) {
    const barcode = barcodeCode(checkBarcode(values.codeBarres.trim()));
    if (barcode !== null) errors.codeBarres = barcode;
  }
  if (values.unitId === "") errors.unitId = "unite";
  const quantity = parseQuantity(values.quantite);
  if (quantity === null) errors.quantite = "quantite";
  else if (!decimal && !Number.isInteger(quantity)) errors.quantite = "entier";
  if (!isBlank(values.prixVente) && parseAmount(values.prixVente) === null)
    errors.prixVente = "montant";
  if (!isBlank(values.prixAchat) && parseAmount(values.prixAchat) === null)
    errors.prixAchat = "montant";
  if (!isBlank(values.seuilAlerte)) {
    const threshold = parseQuantity(values.seuilAlerte);
    if (threshold === null) errors.seuilAlerte = "quantite";
    else if (!decimal && !Number.isInteger(threshold)) errors.seuilAlerte = "entier";
  }
  return errors;
}

/**
 * Le corps envoyé. Sans la permission de voir les prix, ni le prix de vente ni le prix d'achat
 * ne partent : l'API les refuserait.
 */
export function toQuickPayload(
  values: QuickValues,
  allowed: { sellPrice: boolean; cost: boolean },
): QuickCreatePayload {
  const code = values.codeBarres.trim();
  return {
    nom: cleanValue({ type: "commercial" }, values.nom),
    unitId: values.unitId,
    quantite: parseQuantity(values.quantite) ?? 0,
    ...(allowed.sellPrice
      ? { prixVente: isBlank(values.prixVente) ? null : parseAmount(values.prixVente) }
      : {}),
    ...(allowed.cost && !isBlank(values.prixAchat)
      ? { prixAchat: parseAmount(values.prixAchat) ?? 0 }
      : {}),
    ...(isBlank(values.seuilAlerte)
      ? {}
      : { seuilAlerte: parseQuantity(values.seuilAlerte) ?? 0 }),
    ...(values.categoryId === null ? {} : { categoryId: values.categoryId }),
    ...(code === "" ? {} : { codeBarres: code }),
    ...(values.imageUrl === "" ? {} : { imageUrl: values.imageUrl }),
  };
}
