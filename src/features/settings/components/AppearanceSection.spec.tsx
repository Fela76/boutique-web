import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEXT_SIZE_STORAGE_KEY } from "@/lib/theme/text-size";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";
import { renderWithProviders } from "@/test/render";
import { AppearanceSection } from "./AppearanceSection";

vi.mock("@/lib/auth/use-current-user", async () => {
  const { adminFixture } = await import("../lib/fixtures");
  return { useCurrentUser: () => ({ data: adminFixture }) };
});

describe("AppearanceSection", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-text-size");
    document.documentElement.classList.remove("dark");
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("le texte « Grande » s'applique tout de suite à toute l'application et reste gardé", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppearanceSection />);

    await user.click(screen.getByRole("radio", { name: "Grande" }));
    expect(document.documentElement.getAttribute("data-text-size")).toBe("large");
    expect(localStorage.getItem(TEXT_SIZE_STORAGE_KEY)).toBe("large");

    await user.click(screen.getByRole("radio", { name: "Normale" }));
    expect(document.documentElement.hasAttribute("data-text-size")).toBe(false);
  });

  it("le thème : clair, sombre ou comme le téléphone", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppearanceSection />);

    await user.click(screen.getByRole("radio", { name: "Sombre" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await user.click(screen.getByRole("radio", { name: "Comme le téléphone" }));
    expect(screen.getByRole("radio", { name: "Comme le téléphone" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});
