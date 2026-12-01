"use client";

import { useEffect, useRef } from "react";
import { createWedgeDetector } from "./wedge-detector";

/** Un champ où l'on tape : le lecteur y écrit comme l'utilisateur, on ne lui vole pas la saisie. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/**
 * Écoute le lecteur de codes-barres USB ou Bluetooth (mode clavier) sur toute
 * la page, tant qu'aucun champ de saisie n'a le focus. `onScan` reçoit le code.
 */
export function useKeyboardScanner(onScan: (code: string) => void, enabled = true): void {
  // Toujours la dernière fonction, sans réinstaller l'écouteur à chaque rendu.
  const callback = useRef(onScan);
  useEffect(() => {
    callback.current = onScan;
  });

  useEffect(() => {
    if (!enabled) return;
    const detector = createWedgeDetector();
    const onKeyDown = (event: KeyboardEvent): void => {
      if (isEditable(event.target)) {
        detector.reset();
        return;
      }
      const code = detector.push(event.key, event.timeStamp);
      if (code !== null) {
        // L'Entrée du lecteur ne doit ni valider un formulaire ni cliquer un bouton.
        event.preventDefault();
        callback.current(code);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
