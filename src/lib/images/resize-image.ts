/** Taille maximale (en pixels) du grand côté d'une photo de produit enregistrée. */
export const IMAGE_MAX_SIDE = 512;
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

/** Qualités essayées, de la meilleure à la plus légère : on garde la première qui tient dans la limite. */
const QUALITIES = [0.82, 0.7, 0.58, 0.46, 0.34, 0.24];
/** Si même la plus légère est trop lourde, on réduit encore la taille. */
const SHRINK_STEPS = [1, 0.8, 0.64];

/** Le navigateur sait-il écrire du webp ? (Safari ancien : non, il répond en png.) */
function canWriteWebp(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL("image/webp", 0.5).startsWith("data:image/webp");
}

function draw(
  bitmap: ImageBitmap,
  width: number,
  height: number,
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  // Fond blanc : un PNG transparent ne devient pas noir en JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

/**
 * Réduit une photo (prise ou choisie) à 512 px au plus et 60 Ko au plus, en webp quand le
 * navigateur le sait (sinon jpeg). Le résultat « data:image/… » voyage avec le produit, hors
 * ligne comme en ligne. Renvoie `null` si le fichier n'est pas une image lisible ou reste trop lourd.
 */
export async function imageFileToDataUrl(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const base = fitSize(bitmap.width, bitmap.height);
    for (const shrink of SHRINK_STEPS) {
      const canvas = draw(
        bitmap,
        Math.max(1, Math.round(base.width * shrink)),
        Math.max(1, Math.round(base.height * shrink)),
      );
      if (canvas === null) return null;
      const type = canWriteWebp(canvas) ? "image/webp" : "image/jpeg";
      for (const quality of QUALITIES) {
        const url = canvas.toDataURL(type, quality);
        if (url.length <= IMAGE_MAX_LENGTH) return url;
      }
    }
    return null;
  } finally {
    bitmap.close();
  }
}
