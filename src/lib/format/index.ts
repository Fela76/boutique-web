/**
 * Formats d'affichage. Tout montant, date ou téléphone affiché passe par ici.
 */
const gnf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** 125000 → « 125 000 GNF » (espaces insécables). */
export function formatGNF(amount: number): string {
  return `${gnf.format(amount)} GNF`;
}

const quantity = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

/** 1.5 → « 1,5 » ; 2 → « 2 ». */
export function formatQuantity(value: number): string {
  return quantity.format(value);
}

/** ISO → « jj/mm/aaaa ». */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Africa/Conakry",
  }).format(date);
}

/**
 * Numéro guinéen → « +224 622 00 00 00 ». Un numéro qui ne ressemble pas à un
 * mobile guinéen (9 chiffres commençant par 6) est rendu tel quel.
 */
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("224") ? digits.slice(3) : digits;
  if (!/^6\d{8}$/.test(local)) {
    return raw;
  }
  return `+224 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
}
