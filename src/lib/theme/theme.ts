/** Choix de l'utilisateur : clair, sombre, ou celui du système (par défaut). */
export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "boutik-theme";
export const DARK_CLASS = "dark";

export function parsePreference(raw: string | null): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return preference;
}

/**
 * Script exécuté dans `<head>` avant le premier affichage : il pose la classe
 * `dark` pour que la page ne clignote pas en clair au chargement. Il doit
 * rester autonome (il s'exécute avant React) et ne jamais lever d'erreur : le
 * stockage peut être bloqué (navigation privée).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle(${JSON.stringify(DARK_CLASS)},d)}catch(e){}})()`;
