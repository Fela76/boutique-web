/** Mêmes bornes que l'API (`labels/label-layout.ts`) : 24 étiquettes par page A4, 240 au plus. */
export const LABELS_PER_PAGE = 24;
export const MAX_COPIES = 240;

/** Le nombre saisi, ou `null` s'il n'est pas un entier de 1 à 240. */
export function parseCopies(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const copies = Number(text);
  return copies >= 1 && copies <= MAX_COPIES ? copies : null;
}

/** Nombre de pages A4 pour `copies` étiquettes. */
export function pagesFor(copies: number): number {
  return Math.max(1, Math.ceil(copies / LABELS_PER_PAGE));
}

/**
 * L'adresse du PDF, par le proxy du web (`/api/...`) : le navigateur envoie ses
 * cookies, le jeton ne quitte jamais le serveur.
 */
export function labelsUrl(params: {
  productId: string;
  copies: number;
  packagingId?: string;
}): string {
  const query = new URLSearchParams({ copies: String(params.copies) });
  if (params.packagingId !== undefined) {
    query.set("packagingId", params.packagingId);
  }
  return `/api/products/${params.productId}/labels?${query.toString()}`;
}
