/** Formats acceptés pour un logo ou une photo de profil. */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export class ImageError extends Error {
  constructor(readonly reason: "format" | "lecture" | "poids") {
    super(reason);
  }
}

/** Le plus grand carré centré dans une image de `width` × `height`. */
export function centeredSquare(
  width: number,
  height: number,
): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height);
  return {
    sx: Math.floor((width - side) / 2),
    sy: Math.floor((height - side) / 2),
    side,
  };
}

/** Poids en octets d'une image « data: » en base 64. */
export function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Les tailles essayées dans l'ordre : on baisse d'abord la qualité, puis la taille, jusqu'à passer
 * sous le poids voulu. Le premier essai est la taille demandée à bonne qualité.
 */
export function compressionSteps(maxPx: number): { px: number; quality: number }[] {
  const sizes = [
    maxPx,
    Math.round(maxPx * 0.75),
    Math.round(maxPx * 0.5),
    Math.round(maxPx * 0.35),
  ];
  return sizes.flatMap((px) => [0.85, 0.7, 0.55].map((quality) => ({ px, quality })));
}

function isAccepted(type: string): boolean {
  return (IMAGE_TYPES as readonly string[]).includes(type);
}

async function loadBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    throw new ImageError("lecture");
  }
}

/**
 * Prend une image choisie sur l'appareil, la recadre en carré (centré) et la compresse sur
 * l'appareil : `maxPx` de côté au plus, `maxKo` au plus. Rend une image « data:image/jpeg ».
 */
export async function compressSquareImage(
  file: File,
  { maxPx, maxKo }: { maxPx: number; maxKo: number },
): Promise<string> {
  if (!isAccepted(file.type)) throw new ImageError("format");
  const bitmap = await loadBitmap(file);
  const { sx, sy, side } = centeredSquare(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context === null) throw new ImageError("lecture");
  for (const { px, quality } of compressionSteps(maxPx)) {
    const target = Math.min(px, side);
    canvas.width = target;
    canvas.height = target;
    // Un PNG transparent devient un JPEG : le fond transparent serait noir sans cette couche blanche.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, target, target);
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrlBytes(dataUrl) <= maxKo * 1024) {
      bitmap.close();
      return dataUrl;
    }
  }
  bitmap.close();
  throw new ImageError("poids");
}
