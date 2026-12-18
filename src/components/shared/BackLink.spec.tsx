import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { noteVisit, resetVisits } from "@/lib/navigation/history";
import { renderWithProviders } from "@/test/render";
import { ScreenHeader } from "./ScreenHeader";

const back = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push, replace: vi.fn(), prefetch: vi.fn() }),
}));

describe("flèche retour", () => {
  beforeEach(() => {
    resetVisits();
    back.mockClear();
    push.mockClear();
    vi.useRealTimers();
  });

  it("revient à la page d'où l'on vient quand il y en a une", async () => {
    noteVisit("/produits");
    noteVisit("/stock/a-commander");
    renderWithProviders(<ScreenHeader title="À commander" backHref="/stock" />);

    await userEvent.click(screen.getByRole("link", { name: "Retour" }));

    expect(back).toHaveBeenCalledTimes(1);
  });

  it("sans page précédente, laisse le lien mener à l'écran parent", async () => {
    noteVisit("/stock/a-commander");
    renderWithProviders(<ScreenHeader title="À commander" backHref="/stock" />);

    const link = screen.getByRole("link", { name: "Retour" });
    expect(link).toHaveAttribute("href", "/stock");
    await userEvent.click(link);

    expect(back).not.toHaveBeenCalled();
  });

  it("si le retour ne change pas de page, va à l'écran parent", async () => {
    noteVisit("/produits/fiche");
    noteVisit("/produits/fiche?id=1");
    renderWithProviders(<ScreenHeader title="Fiche" backHref="/produits" />);

    await userEvent.click(screen.getByRole("link", { name: "Retour" }));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/produits"));
  });
});
