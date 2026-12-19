/**
 * Le logiciel (pas la boutique de l'utilisateur) : son nom est provisoire. Pour le renommer, on ne
 * change que ces lignes : manifeste PWA, titre de l'onglet, logo de l'application et reçu en dépendent.
 */
export const APP_NAME = "Boutik";
/** Nom court sous l'icône de l'écran d'accueil. */
export const APP_SHORT_NAME = "Boutique";
/** Lettre du logo de l'application (menu latéral et rail). */
export const APP_INITIAL = APP_NAME.slice(0, 1).toUpperCase();
/** Version affichée dans « À propos » (injectée au build depuis package.json). */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";
