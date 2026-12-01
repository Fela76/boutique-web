import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ZXING_WASM_SHA256 } from "barcode-detector/ponyfill";
import { describe, expect, it } from "vitest";
import { ZXING_WASM_URL } from "./camera-detector";

/** Le fichier de calcul que l'application sert elle-même, là où `ZXING_WASM_URL` le cherche. */
const served = join(process.cwd(), "public", ZXING_WASM_URL);

describe("fichier de lecture des codes-barres hébergé (ZXing WebAssembly)", () => {
  it("est présent dans public/vendor, là où l'application le cherche", () => {
    expect(ZXING_WASM_URL).toBe("/vendor/zxing_reader.wasm");
    expect(() => readFileSync(served)).not.toThrow();
  });

  it("est un vrai fichier WebAssembly", () => {
    const magic = readFileSync(served).subarray(0, 4);

    expect([...magic]).toEqual([0x00, 0x61, 0x73, 0x6d]);
  });

  it("est exactement celui de la version de la bibliothèque installée (empreinte SHA-256)", () => {
    const actual = createHash("sha256").update(readFileSync(served)).digest("hex");

    // Si ce test échoue après une mise à jour de `barcode-detector`, recopier
    // `node_modules/zxing-wasm/dist/reader/zxing_reader.wasm` dans `public/vendor/`.
    expect(actual).toBe(ZXING_WASM_SHA256);
  });
});
