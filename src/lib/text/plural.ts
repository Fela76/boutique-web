/**
 * Pluriel simple d'un nom d'unité ou de conditionnement saisi par le commerçant :
 * « carton » → « cartons », « seau » → « seaux ». Les abréviations (kg, l) ne changent pas.
 */
export function plural(word: string): string {
  const trimmed = word.trim();
  if (trimmed.length <= 2 || /[sxz)\d]$/i.test(trimmed)) return trimmed;
  return /(au|eu)$/i.test(trimmed) ? `${trimmed}x` : `${trimmed}s`;
}

/** Le nom tel qu'il se lit au milieu d'une phrase : « Carton » → « carton ». */
export function inSentence(word: string): string {
  return word.trim().toLocaleLowerCase("fr");
}
