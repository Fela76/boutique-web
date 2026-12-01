/**
 * Lecteur de codes-barres USB ou Bluetooth « en mode clavier » : il tape le code
 * d'un trait, à quelques millisecondes d'intervalle, puis valide avec Entrée.
 * Un humain tape bien plus lentement : c'est ce rythme qui distingue un scan
 * d'une frappe, sans avoir à choisir un champ où écrire.
 *
 * Sans dépendance : on lui donne chaque touche et son heure, il rend le code
 * quand un scan est complet.
 */
export interface WedgeOptions {
  /** Écart maximal entre deux caractères d'un même scan (ms). Un lecteur reste sous ~30 ms. */
  maxGapMs?: number;
  /** Longueur minimale d'un code : en dessous, c'est une frappe, pas un scan. */
  minLength?: number;
}

export interface WedgeDetector {
  /** Reçoit une touche ; renvoie le code quand Entrée termine un scan complet, sinon `null`. */
  push(key: string, at: number): string | null;
  reset(): void;
}

export const DEFAULT_MAX_GAP_MS = 50;
export const DEFAULT_MIN_LENGTH = 4;

export function createWedgeDetector(options: WedgeOptions = {}): WedgeDetector {
  const maxGap = options.maxGapMs ?? DEFAULT_MAX_GAP_MS;
  const minLength = options.minLength ?? DEFAULT_MIN_LENGTH;
  let buffer = "";
  let last = 0;

  return {
    push(key, at) {
      if (key === "Enter") {
        const code = buffer;
        const fast = at - last <= maxGap;
        buffer = "";
        return fast && code.length >= minLength ? code : null;
      }
      // Maj, Tab, flèches… ne sont ni du code ni une pause : on les laisse passer.
      if (key.length !== 1) return null;
      // Trop lent : ce n'est plus le même scan, on repart de ce caractère.
      if (buffer !== "" && at - last > maxGap) buffer = "";
      buffer += key;
      last = at;
      return null;
    },
    reset() {
      buffer = "";
    },
  };
}
