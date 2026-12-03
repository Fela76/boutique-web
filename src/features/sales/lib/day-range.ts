/**
 * La journée de la boutique : minuit à 23 h 59 (heure de Conakry, qui est celle de
 * l'heure universelle, sans décalage). Sert de période par défaut à « Ventes du jour ».
 */
export function dayRange(now: Date = new Date()): { from: string; to: string } {
  const day = now.toISOString().slice(0, 10);
  return { from: `${day}T00:00:00.000Z`, to: `${day}T23:59:59.999Z` };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ce que lit le champ de recherche (clavier, lecteur USB ou QR du reçu). */
export type SearchIntent =
  { kind: "text"; text: string } | { kind: "saleId"; id: string };

/** Un identifiant de vente (QR d'un reçu provisoire) ouvre la vente ; le reste est une recherche. */
export function readSearch(input: string): SearchIntent {
  const text = input.trim();
  return UUID.test(text)
    ? { kind: "saleId", id: text.toLowerCase() }
    : { kind: "text", text };
}
