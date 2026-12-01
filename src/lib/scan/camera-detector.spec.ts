import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { locateZXingFile, RETAIL_FORMATS, ZXING_WASM_URL } from "./camera-detector";

const library = vi.hoisted(() => ({
  setZXingModuleOverrides: vi.fn(),
  constructed: [] as { formats: string[] }[],
  results: [] as { rawValue: string }[],
}));

vi.mock("barcode-detector/ponyfill", () => ({
  setZXingModuleOverrides: library.setZXingModuleOverrides,
  BarcodeDetector: class {
    constructor(options: { formats: string[] }) {
      library.constructed.push(options);
    }
    detect(): Promise<{ rawValue: string }[]> {
      return Promise.resolve(library.results);
    }
  },
}));

const video = {} as HTMLVideoElement;

describe("locateZXingFile", () => {
  it("sert le fichier .wasm depuis l'application, pas depuis un CDN", () => {
    expect(locateZXingFile("zxing_reader.wasm", "https://cdn.example/")).toBe(
      ZXING_WASM_URL,
    );
  });

  it("laisse les autres fichiers à leur adresse habituelle", () => {
    expect(locateZXingFile("autre.js", "/base/")).toBe("/base/autre.js");
  });
});

describe("createCodeDetector", () => {
  beforeEach(() => {
    vi.resetModules();
    library.setZXingModuleOverrides.mockClear();
    library.constructed.length = 0;
    library.results = [];
  });
  afterEach(() => vi.unstubAllGlobals());

  async function load() {
    return (await import("./camera-detector")).createCodeDetector();
  }

  it("lit les formats d'une boutique : EAN-13, EAN-8, UPC, Code 128 et Code 39", async () => {
    await load();

    expect(library.constructed).toEqual([{ formats: [...RETAIL_FORMATS] }]);
    expect(RETAIL_FORMATS).toContain("ean_13");
    expect(RETAIL_FORMATS).toContain("code_128");
  });

  it("branche le fichier de calcul hébergé, une seule fois même après plusieurs créations", async () => {
    await load();
    await load();

    expect(library.setZXingModuleOverrides).toHaveBeenCalledTimes(1);
    const [overrides] = library.setZXingModuleOverrides.mock.calls[0] as [
      { locateFile: typeof locateZXingFile },
    ];
    expect(overrides.locateFile("zxing_reader.wasm", "https://cdn/")).toBe(
      ZXING_WASM_URL,
    );
  });

  it("renvoie le premier code lu, ou null s'il n'y en a pas", async () => {
    const detector = await load();

    library.results = [];
    expect(await detector.detect(video)).toBeNull();

    library.results = [{ rawValue: "6001234567890" }, { rawValue: "autre" }];
    expect(await detector.detect(video)).toBe("6001234567890");
  });

  it("préfère le détecteur natif du navigateur quand il existe", async () => {
    const nativeFormats: string[][] = [];
    vi.stubGlobal(
      "BarcodeDetector",
      class {
        constructor(options: { formats: string[] }) {
          nativeFormats.push(options.formats);
        }
        detect(): Promise<{ rawValue: string }[]> {
          return Promise.resolve([{ rawValue: "natif-123" }]);
        }
      },
    );

    const detector = await load();

    expect(await detector.detect(video)).toBe("natif-123");
    expect(nativeFormats).toHaveLength(1);
    expect(library.constructed).toHaveLength(0);
  });

  it("retombe sur la bibliothèque si le détecteur natif refuse l'un des formats", async () => {
    vi.stubGlobal(
      "BarcodeDetector",
      class {
        constructor() {
          throw new TypeError("format non pris en charge");
        }
      },
    );
    library.results = [{ rawValue: "embarque-456" }];

    const detector = await load();

    expect(await detector.detect(video)).toBe("embarque-456");
    expect(library.constructed).toHaveLength(1);
  });
});
