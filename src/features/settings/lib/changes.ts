/**
 * Ce qui a changé entre les valeurs d'origine et celles du formulaire : seuls les champs modifiés
 * sont envoyés (le journal d'audit n'inscrit que ceux-là). Une liste est comparée sans tenir
 * compte de l'ordre.
 */
export function changedFields<
  T extends Record<string, string | number | boolean | string[]>,
>(initial: T, current: T): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(current) as (keyof T)[]) {
    const before = initial[key];
    const after = current[key];
    const same =
      Array.isArray(before) && Array.isArray(after)
        ? before.length === after.length &&
          [...before].sort().join() === [...after].sort().join()
        : before === after;
    if (!same) changes[key] = after;
  }
  return changes;
}
