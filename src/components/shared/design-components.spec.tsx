import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { renderWithProviders } from "@/test/render";
import { FloatingScanButton } from "./FloatingScanButton";
import { Modal } from "./Modal";
import { StatCard } from "./StatCard";
import { ToastProvider, useToast } from "./Toast";

afterEach(() => {
  vi.useRealTimers();
});

describe("Button", () => {
  it("est une pilule, avec la variante jaune", () => {
    renderWithProviders(<Button variant="accent">Scanner</Button>);
    const button = screen.getByRole("button", { name: "Scanner" });
    expect(button).toHaveClass("rounded-full", "bg-accent", "min-h-12");
  });
});

describe("Input", () => {
  it("garde un champ simple sans icône", () => {
    renderWithProviders(<Input aria-label="Nom" />);
    expect(screen.getByRole("textbox", { name: "Nom" })).toHaveClass("bg-muted");
  });

  it("place l'icône à gauche et la cache aux lecteurs d'écran", () => {
    renderWithProviders(<Input aria-label="Recherche" icon={<svg data-testid="i" />} />);
    expect(screen.getByRole("textbox", { name: "Recherche" })).toHaveClass("pl-12");
    expect(screen.getByTestId("i").closest("[aria-hidden]")).not.toBeNull();
  });
});

describe("StatCard", () => {
  it("affiche le libellé et la valeur", () => {
    renderWithProviders(<StatCard label="Ventes" value="7" tone="hero" />);
    expect(screen.getByText("Ventes")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
  });
});

describe("Modal", () => {
  it("n'affiche rien quand elle est fermée", () => {
    renderWithProviders(
      <Modal open={false} title="Titre" onClose={() => undefined}>
        Contenu
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("ferme avec la croix, le bouton Fermer, le voile et Échap", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <Modal open title="Titre" onClose={onClose} actions={<Button>Valider</Button>}>
        Contenu
      </Modal>,
    );
    expect(screen.getByRole("dialog", { name: "Titre" })).toBeInTheDocument();
    // La croix et le bouton « Fermer » portent le même nom.
    const closers = screen.getAllByRole("button", { name: "Fermer" });
    expect(closers).toHaveLength(2);
    await user.click(closers[0] as HTMLElement);
    await user.click(closers[1] as HTMLElement);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("dialog").parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("ne se ferme pas quand on clique dans la fenêtre", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <Modal open title="Titre" onClose={onClose}>
        Contenu
      </Modal>,
    );
    await user.click(screen.getByText("Contenu"));
    expect(onClose).not.toHaveBeenCalled();
  });
});

function ToastTrigger() {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast.show("Enregistré", "success")}>
      Montrer
    </button>
  );
}

describe("Toast", () => {
  it("s'affiche puis disparaît après 2,4 s", () => {
    vi.useFakeTimers();
    renderWithProviders(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>,
    );
    act(() => screen.getByRole("button", { name: "Montrer" }).click());
    expect(screen.getByText("Enregistré")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2500));
    expect(screen.queryByText("Enregistré")).not.toBeInTheDocument();
  });
});

describe("FloatingScanButton", () => {
  it("déclenche l'action et porte un nom accessible", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<FloatingScanButton onClick={onClick} />);
    await user.click(screen.getByRole("button", { name: "Scanner un produit" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
