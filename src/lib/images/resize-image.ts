/** Taille maximale (en pixels) du grand côté d'une photo de produit enregistrée. */
export const IMAGE_MAX_SIDE = 320;
/** Au-delà, l'API refuse l'image (même valeur que `MAX_IMAGE_LENGTH` de l'API). */
export const IMAGE_MAX_LENGTH = 60_000;

/** Taille réduite pour que le grand côté ne dépasse pas `max` (jamais agrandie). */
export function fitSize(
  width: number,
  height: number,
  max: number = IMAGE_MAX_SIDE,
): { width: number; height: number } {
  const ratio = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Réduit une photo (prise ou choisie) en petit JPEG « data:image/jpeg;base64,… »
 * qui voyage avec le produit, hors ligne comme en ligne. Renvoie `null` si le
 * fichier n'est pas une image lisible ou reste trop lourd.
 */
export async function imageFileToDataUrl(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const { width, height } = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  // Fond blanc : un PNG transparent ne devient pas noir en JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= IMAGE_MAX_LENGTH) return url;
  }
  return null;
}
