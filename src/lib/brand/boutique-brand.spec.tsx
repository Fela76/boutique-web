import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { BRAND_STORAGE_KEY, saveBoutiqueBrand, useBoutiqueBrand } from "./boutique-brand";

describe("useBoutiqueBrand", () => {
  beforeEach(() => localStorage.clear());

  it("ne connaît rien avant la première connexion", () => {
    const { result } = renderHook(() => useBoutiqueBrand());
    expect(result.current).toBeNull();
  });

  it("garde le nom et le logo, et prévient les écrans ouverts", () => {
    const { result } = renderHook(() => useBoutiqueBrand());
    act(() =>
      saveBoutiqueBrand({ nom: "Chez Fodé", logoUrl: "data:image/png;base64,AAA" }),
    );
    expect(result.current).toEqual({
      nom: "Chez Fodé",
      logoUrl: "data:image/png;base64,AAA",
    });
    expect(localStorage.getItem(BRAND_STORAGE_KEY)).toContain("Chez Fodé");
  });

  it("ignore une valeur abîmée", () => {
    localStorage.setItem(BRAND_STORAGE_KEY, "{pas du json");
    const { result } = renderHook(() => useBoutiqueBrand());
    expect(result.current).toBeNull();
  });
});
