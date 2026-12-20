import { isBlank, parseAmount } from "./amounts";

/**
 * Les prix d'une unité vendable (la pièce, ou un carton), tels qu'on les tape : du texte.
 * Détail : `prixMin` (minimum) et `prixVente` (conseillé). Gros : `prixMinGros` et `prixGros`.
 */
export const TARIFF_KEYS = ["prixMin", "prixMinGros", "prixVente", "prixGros"] as const;
export type TariffKey = (typeof TARIFF_KEYS)[number];
export type TariffValues = Record<TariffKey, string>;

/** Le code est aussi la clé du texte : `produits.formulaire.erreurs.<code>`. */
export type TariffError = "montant" | "minimumTropHaut";
export type TariffErrors = Partial<Record<TariffKey, TariffError>>;

export const EMPTY_TARIFFS: TariffValues = {
  prixMin: "",
  prixMinGros: "",
  prixVente: "",
  prixGros: "",
};

/** Un montant facultatif : vide, ou un entier de GNF. */
function amountError(text: string): TariffError | undefined {
  return !isBlank(text) && parseAmount(text) === null ? "montant" : undefined;
}

/**
 * Contrôles d'une unité : chaque prix est un montant entier, et un minimum ne dépasse jamais
 * le prix conseillé du même tarif. Un prix sous le prix d'achat n'est qu'un avertissement.
 */
export function validateTariffs(values: TariffValues): TariffErrors {
  const errors: TariffErrors = {};
  for (const key of TARIFF_KEYS) {
    const error = amountError(values[key]);
    if (error !== undefined) errors[key] = error;
  }
  const tooHigh = (min: string, listed: string): boolean => {
    const minimum = parseAmount(min);
    const price = parseAmount(listed);
    return minimum !== null && price !== null && minimum > price;
  };
  if (errors.prixMin === undefined && tooHigh(values.prixMin, values.prixVente)) {
    errors.prixMin = "minimumTropHaut";
  }
  if (errors.prixMinGros === undefined && tooHigh(values.prixMinGros, values.prixGros)) {
    errors.prixMinGros = "minimumTropHaut";
  }
  return errors;
}

/** Le gros plus cher que le détail : probablement une inversion, signalée sans bloquer. */
export function grosAboveDetail(values: TariffValues): boolean {
  const above = (gros: string, detail: string): boolean => {
    const high = parseAmount(gros);
    const low = parseAmount(detail);
    return high !== null && low !== null && high > low;
  };
  return (
    above(values.prixGros, values.prixVente) || above(values.prixMinGros, values.prixMin)
  );
}

/** Le texte saisi en montant, ou `null` s'il est vide ou invalide. */
export function tariffPayload(values: TariffValues): {
  prixMin: number | null;
  prixMinGros: number | null;
  prixVente: number | null;
  prixGros: number | null;
} {
  return {
    prixMin: parseAmount(values.prixMin),
    prixMinGros: parseAmount(values.prixMinGros),
    prixVente: parseAmount(values.prixVente),
    prixGros: parseAmount(values.prixGros),
  };
}
