import { describe, expect, it } from "vitest";
import { fitSize } from "./resize-image";

describe("fitSize", () => {
  it("réduit le grand côté à 320 px en gardant les proportions", () => {
    expect(fitSize(1600, 800)).toEqual({ width: 320, height: 160 });
    expect(fitSize(600, 1200)).toEqual({ width: 160, height: 320 });
  });

  it("n'agrandit jamais une petite image", () => {
    expect(fitSize(100, 50)).toEqual({ width: 100, height: 50 });
  });
});
