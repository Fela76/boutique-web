import { describe, expect, it } from "vitest";
import { centeredSquare, compressionSteps, dataUrlBytes } from "./compress-image";

describe("centeredSquare", () => {
  it("prend le plus grand carré centré", () => {
    expect(centeredSquare(1200, 800)).toEqual({ sx: 200, sy: 0, side: 800 });
    expect(centeredSquare(600, 900)).toEqual({ sx: 0, sy: 150, side: 600 });
    expect(centeredSquare(512, 512)).toEqual({ sx: 0, sy: 0, side: 512 });
  });
});

describe("compressionSteps", () => {
  it("commence à la taille demandée et ne dépasse jamais", () => {
    const steps = compressionSteps(512);
    expect(steps[0]).toEqual({ px: 512, quality: 0.85 });
    expect(Math.max(...steps.map((s) => s.px))).toBe(512);
    expect(steps.at(-1)?.px).toBeLessThan(256);
  });
});

describe("dataUrlBytes", () => {
  it("compte les octets de la base 64", () => {
    expect(dataUrlBytes(`data:image/png;base64,${"A".repeat(4000)}`)).toBe(3000);
  });
});
