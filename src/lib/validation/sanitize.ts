/**
 * Nettoyage commun d'un texte saisi (miroir de `sanitize.ts` de l'API) : Unicode NFC, contrôles et
 * invisibles retirés, espaces de bord retirés, espaces multiples réduits à un.
 */

const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
const INVISIBLE = /[\u200B-\u200F\u2028-\u202E\u2060-\u2064\uFEFF\u00AD\u180E]/g;

/** Nettoie un texte ; `multiline` garde les retours à la ligne (au plus une ligne vide de suite). */
export function cleanText(value: string, multiline = false): string {
  let text = value.normalize("NFC");
  text = text.replace(/\r\n?/g, "\n");
  text = text.replace(/[\t\v\f]/g, " ");
  if (!multiline) {
    text = text.replace(/\n/g, " ");
  }
  text = text.replace(INVISIBLE, "").replace(CONTROL, "");
  if (multiline) {
    return text
      .split("\n")
      .map((line) => line.replace(/\s+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Nettoyage PENDANT la frappe : on retire les caractères interdits (contrôles, invisibles) et on
 * réduit les espaces multiples, mais on garde l'espace final (sinon on ne pourrait plus taper
 * « Jus d'orange »).
 */
export function cleanWhileTyping(value: string, multiline = false): string {
  let text = value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\v\f]/g, " ");
  if (!multiline) {
    text = text.replace(/\n/g, " ");
  }
  text = text.replace(INVISIBLE, "").replace(CONTROL, "");
  text = multiline ? text.replace(/[^\S\n]{2,}/g, " ") : text.replace(/\s{2,}/g, " ");
  return text.replace(/^\s+/, "");
}
