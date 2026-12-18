/**
 * Mémoire très simple de la navigation dans l'application : combien de pages différentes ont
 * été ouvertes depuis le chargement. Tant qu'on n'a vu qu'une page, « Retour » ne peut pas
 * revenir en arrière (on risquerait de sortir de l'application) : il va à l'écran parent.
 */
let visits = 0;
let lastPath: string | null = null;

/** À appeler à chaque changement de page. Un même chemin répété n'est compté qu'une fois. */
export function noteVisit(path: string): void {
  if (path === lastPath) return;
  lastPath = path;
  visits += 1;
}

/** Vrai si une page de l'application a été ouverte avant celle-ci. */
export function hasPreviousPage(): boolean {
  return visits > 1;
}

/** Pour les tests. */
export function resetVisits(): void {
  visits = 0;
  lastPath = null;
}
