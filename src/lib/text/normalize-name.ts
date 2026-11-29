/**
 * Forme comparable d'un texte : sans accent, sans majuscule, espaces
 * simplifiés. Même règle que l'API (`common/text/normalize-name.ts`) : « Boîte »
 * et « boite » sont le même nom. Sert aux recherches dans les listes déroulantes.
 */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}
