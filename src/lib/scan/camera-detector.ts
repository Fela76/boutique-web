/**
 * Lecture des codes-barres par la caméra. Le détecteur natif du navigateur
 * (Chrome sur Android) est utilisé s'il existe ; sinon on prend celui de la
 * bibliothèque `barcode-detector`, qui calcule avec un petit programme
 * WebAssembly (ZXing). Ce fichier est servi par l'application elle-même
 * (`public/vendor`) et non par un CDN : la lecture marche donc sans Internet.
 */

/** Les formats d'une boutique : EAN-13 et EAN-8 (produits), UPC, Code 128 et Code 39 (étiquettes). */
export const RETAIL_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
] as const;

/** Où l'application sert le fichier de calcul (copié depuis `zxing-wasm`, vérifié par un test). */
export const ZXING_WASM_URL = "/vendor/zxing_reader.wasm";

export interface CodeDetector {
  /** Le premier code lu dans l'image de la caméra, ou `null`. */
  detect(source: HTMLVideoElement): Promise<string | null>;
}

interface DetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type DetectorConstructor = new (options: { formats: string[] }) => DetectorLike;

/** Adresse du fichier de calcul : le nôtre pour le `.wasm`, l'adresse habituelle pour le reste. */
export function locateZXingFile(path: string, prefix: string): string {
  return path.endsWith(".wasm") ? ZXING_WASM_URL : prefix + path;
}

let configured = false;

export async function createCodeDetector(): Promise<CodeDetector> {
  const { BarcodeDetector, setZXingModuleOverrides } =
    await import("barcode-detector/ponyfill");
  if (!configured) {
    setZXingModuleOverrides({ locateFile: locateZXingFile });
    configured = true;
  }
  const formats = [...RETAIL_FORMATS];
  const native = (globalThis as { BarcodeDetector?: DetectorConstructor })
    .BarcodeDetector;

  let detector: DetectorLike;
  try {
    detector =
      native !== undefined ? new native({ formats }) : new BarcodeDetector({ formats });
  } catch {
    // Le détecteur natif ne connaît pas l'un de ces formats : on prend celui de la bibliothèque.
    detector = new BarcodeDetector({ formats });
  }
  return {
    detect: async (source) => (await detector.detect(source))[0]?.rawValue ?? null,
  };
}
