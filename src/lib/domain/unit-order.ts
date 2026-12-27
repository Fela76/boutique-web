/**
 * Range les unités dans l'ordre voulu par le profil de la boutique (`ordre` = 1, 2, 3…). Une unité sans
 * ordre (0 ou absent : profil général, ou créée sans Internet) passe après les autres et garde sa place
 * d'origine : sans aucun ordre, la liste reste exactement comme l'API l'a envoyée (tri par nom).
 */
export function inUnitOrder<T extends { ordre?: number }>(units: readonly T[]): T[] {
  const place = (unit: T): number =>
    unit.ordre !== undefined && unit.ordre > 0 ? unit.ordre : Infinity;
  return [...units].sort((a, b) => {
    const first = place(a);
    const second = place(b);
    return first === second ? 0 : first < second ? -1 : 1;
  });
}
