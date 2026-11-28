import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";
import { renderWithProviders } from "@/test/render";
import { ThemeChoice } from "./ThemeChoice";

function stubSystemTheme(dark: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: dark,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe("ThemeChoice", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("suit le système par défaut", () => {
    stubSystemTheme(false);
    renderWithProviders(<ThemeChoice />);
    expect(screen.getByRole("button", { name: "Système" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("garde le choix sombre sur l'appareil et pose la classe sur <html>", async () => {
    stubSystemTheme(false);
    renderWithProviders(<ThemeChoice />);
    await userEvent.click(screen.getByRole("button", { name: "Sombre" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
    expect(screen.getByRole("button", { name: "Sombre" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("le choix clair l'emporte sur un système sombre", async () => {
    stubSystemTheme(true);
    document.documentElement.classList.add("dark");
    renderWithProviders(<ThemeChoice />);
    await userEvent.click(screen.getByRole("button", { name: "Clair" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
