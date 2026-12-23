import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
    expect(screen.getByRole("textbox", { name: "Nom" })).toHaveClass("bg-card");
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
    // La croix a son propre nom ; « Fermer » est le bouton fantôme à côté de l'action.
    await user.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await user.click(screen.getByRole("button", { name: "Fermer" }));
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

  describe("déplaçable", () => {
    const BOX = { left: 800, top: 600, width: 120, height: 60 };
    function boxed(button: HTMLElement) {
      // jsdom ne mesure rien : on donne au bouton sa place d'origine (le décalage s'y ajoute).
      button.getBoundingClientRect = () => {
        const [x, y] = /translate\((-?\d+)px, (-?\d+)px\)/
          .exec(button.style.transform)
          ?.slice(1)
          .map(Number) ?? [0, 0];
        const left = BOX.left + (x ?? 0);
        const top = BOX.top + (y ?? 0);
        return {
          ...BOX,
          left,
          top,
          right: left + BOX.width,
          bottom: top + BOX.height,
          x: left,
          y: top,
          toJSON: () => ({}),
        };
      };
    }
    function drag(button: HTMLElement, dx: number, dy: number) {
      fireEvent.pointerDown(button, { clientX: 950, clientY: 730, pointerId: 1 });
      fireEvent.pointerMove(button, {
        clientX: 950 + dx,
        clientY: 730 + dy,
        pointerId: 1,
      });
      fireEvent.pointerUp(button, { clientX: 950 + dx, clientY: 730 + dy, pointerId: 1 });
      fireEvent.click(button);
    }

    beforeEach(() => window.localStorage.clear());

    it("glisse sans ouvrir le scanner, et garde sa place", () => {
      const onClick = vi.fn();
      const view = renderWithProviders(<FloatingScanButton onClick={onClick} />);
      const button = screen.getByRole("button", { name: "Scanner un produit" });
      boxed(button);

      drag(button, -200, -150);

      expect(onClick).not.toHaveBeenCalled();
      expect(button.style.transform).toBe("translate(-200px, -150px)");
      expect(window.localStorage.getItem("boutik.bouton-scanner")).toBe(
        JSON.stringify({ x: -200, y: -150 }),
      );

      // Au rechargement, il revient là où on l'a laissé ; l'appui suivant ouvre bien le scanner.
      view.unmount();
      renderWithProviders(<FloatingScanButton onClick={onClick} />);
      const again = screen.getByRole("button", { name: "Scanner un produit" });
      boxed(again);
      fireEvent.click(again);
      expect(onClick).toHaveBeenCalledOnce();
    });

    it("ne sort jamais de la fenêtre", () => {
      renderWithProviders(<FloatingScanButton onClick={vi.fn()} />);
      const button = screen.getByRole("button", { name: "Scanner un produit" });
      boxed(button);

      drag(button, 5000, 5000);

      const [x, y] = [...button.style.transform.matchAll(/-?\d+/g)].map((m) =>
        Number(m[0]),
      );
      expect(BOX.left + (x ?? 0) + BOX.width).toBeLessThanOrEqual(window.innerWidth - 8);
      expect(BOX.top + (y ?? 0) + BOX.height).toBeLessThanOrEqual(window.innerHeight - 8);
    });

    it("un simple appui ouvre le scanner et ne déplace rien", () => {
      const onClick = vi.fn();
      renderWithProviders(<FloatingScanButton onClick={onClick} />);
      const button = screen.getByRole("button", { name: "Scanner un produit" });
      boxed(button);

      drag(button, 2, 1);

      expect(onClick).toHaveBeenCalledOnce();
      expect(button.style.transform).toBe("");
    });

    it("se déplace aussi avec les flèches du clavier", () => {
      renderWithProviders(<FloatingScanButton onClick={vi.fn()} />);
      const button = screen.getByRole("button", { name: "Scanner un produit" });
      boxed(button);

      fireEvent.keyDown(button, { key: "ArrowUp" });
      fireEvent.keyDown(button, { key: "ArrowLeft" });

      expect(button.style.transform).toBe("translate(-24px, -24px)");
    });
  });
});
