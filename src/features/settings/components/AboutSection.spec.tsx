import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetInstallStateForTests, startInstallCapture } from "@/lib/pwa/install-app";
import { renderWithProviders } from "@/test/render";
import { AboutSection } from "./AboutSection";

vi.mock("@/lib/auth/use-current-user", async () => {
  const { adminFixture } = await import("../lib/fixtures");
  return { useCurrentUser: () => ({ data: adminFixture }) };
});

vi.mock("@/lib/offline/use-pending-operations", () => ({
  usePendingOperations: () => 0,
}));

function stubDisplayMode(standalone: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: standalone,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

describe("AboutSection : installer l'application", () => {
  beforeEach(() => {
    resetInstallStateForTests();
    stubDisplayMode(false);
    startInstallCapture();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("explique le menu du navigateur tant qu'il ne propose rien", () => {
    renderWithProviders(<AboutSection />);
    expect(screen.getByText(/menu de votre navigateur/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Installer l'application" })).toBeNull();
  });

  it("montre le bouton quand le navigateur propose l'installation, et l'utilise", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AboutSection />);
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    await user.click(screen.getByRole("button", { name: "Installer l'application" }));
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/déjà installée/i)).toBeInTheDocument();
  });

  it("dit que c'est déjà installé quand l'application est ouverte en plein écran", () => {
    stubDisplayMode(true);
    renderWithProviders(<AboutSection />);
    expect(screen.getByText(/déjà installée/i)).toBeInTheDocument();
  });
});
