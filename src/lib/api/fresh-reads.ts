/**
 * Prévient les écrans qu'une réponse du serveur est arrivée après coup, différente de la copie
 * qu'on leur avait montrée en attendant (réseau lent) : ils relisent, sinon l'ancienne liste reste.
 */
const listeners = new Set<() => void>();

export function onFreshRead(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceFreshRead(): void {
  for (const listener of listeners) listener();
}
