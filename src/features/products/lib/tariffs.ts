import { isBlank, parseAmount } from "./amounts";

/**
 * Les prix d'une unité vendable (la pièce, ou un carton), tels qu'on les tape : du texte.
 * Chaque vente se négocie : la fiche ne garde que le plancher de chaque tarif, `prixMin` pour le
 * détail et `prixMinGros` pour le gros.
 */
export const TARIFF_KEYS = ["prixMin", "prixMinGros"] as const;
export type TariffKey = (typeof TARIFF_KEYS)[number];
export type TariffValues = Record<TariffKey, string>;

/** Le code est aussi la clé du texte : `produits.formulaire.erreurs.<code>`. */
export type TariffError = "montant";
export type TariffErrors = Partial<Record<TariffKey, TariffError>>;

export const EMPTY_TARIFFS: TariffValues = {
  prixMin: "",
  prixMinGros: "",
};

/** Un montant facultatif : vide, ou un entier de GNF. */
function amountError(text: string): TariffError | undefined {
  return !isBlank(text) && parseAmount(text) === null ? "montant" : undefined;
}

/**
 * Contrôles d'une unité : chaque minimum est un montant entier. Un prix sous le prix d'achat
 * n'est qu'un avertissement.
 */
export function validateTariffs(values: TariffValues): TariffErrors {
  const errors: TariffErrors = {};
  for (const key of TARIFF_KEYS) {
    const error = amountError(values[key]);
    if (error !== undefined) errors[key] = error;
  }
  return errors;
}

/** Le minimum gros au-dessus du minimum détail : probablement une inversion, signalée sans bloquer. */
export function grosAboveDetail(values: TariffValues): boolean {
  const gros = parseAmount(values.prixMinGros);
  const detail = parseAmount(values.prixMin);
  return gros !== null && detail !== null && gros > detail;
}

/** Le texte saisi en montants, ou `null` s'il est vide ou invalide. */
export function tariffPayload(values: TariffValues): {
  prixMin: number | null;
  prixMinGros: number | null;
} {
  return {
    prixMin: parseAmount(values.prixMin),
    prixMinGros: parseAmount(values.prixMinGros),
  };
}
