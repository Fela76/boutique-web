/** Taille du texte : « Normale » ou « Grande » (utile en boutique). Choix gardé sur l'appareil. */
export type TextSize = "normal" | "large";

export const TEXT_SIZE_STORAGE_KEY = "boutik-text-size";
export const TEXT_SIZE_ATTRIBUTE = "data-text-size";

export function parseTextSize(raw: string | null): TextSize {
  return raw === "large" ? "large" : "normal";
}

/** Posé dans `<head>` avant l'affichage, comme le thème : pas de saut de taille au chargement. */
export const TEXT_SIZE_INIT_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(TEXT_SIZE_STORAGE_KEY)})==="large"){document.documentElement.setAttribute(${JSON.stringify(TEXT_SIZE_ATTRIBUTE)},"large")}}catch(e){}})()`;
