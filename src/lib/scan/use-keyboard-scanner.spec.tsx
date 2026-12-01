import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useKeyboardScanner } from "./use-keyboard-scanner";

function Harness({
  onScan,
  enabled = true,
}: {
  onScan: (code: string) => void;
  enabled?: boolean;
}) {
  useKeyboardScanner(onScan, enabled);
  return (
    <div>
      <input aria-label="Recherche" />
      <button type="button">Un bouton</button>
    </div>
  );
}

/** L'heure des touches est pilotée à la main : le navigateur de test ne date pas les frappes comme un vrai. */
let clock = 0;

function press(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  Object.defineProperty(event, "timeStamp", { value: clock });
  target.dispatchEvent(event);
  return event;
}

/** Tape `text` puis Entrée, une touche toutes les `gap` ms ; renvoie l'événement Entrée. */
function scan(target: Element, text: string, gap: number): KeyboardEvent {
  for (const key of text) {
    press(target, key);
    clock += gap;
  }
  return press(target, "Enter");
}

describe("useKeyboardScanner", () => {
  beforeEach(() => {
    clock = 0;
  });

  it("reçoit le code d'un scan rapide fait sur la page", () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);

    scan(document.body, "6001234567890", 10);

    expect(onScan).toHaveBeenCalledExactlyOnceWith("6001234567890");
  });

  it("l'Entrée du lecteur n'active pas le bouton qui a le focus", () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);
    screen.getByRole("button").focus();

    const enter = scan(screen.getByRole("button"), "6001234567890", 10);

    expect(enter.defaultPrevented).toBe(true);
    expect(onScan).toHaveBeenCalledTimes(1);
  });

  it("ignore une frappe humaine lente", () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);

    const enter = scan(document.body, "6001234567890", 200);

    expect(onScan).not.toHaveBeenCalled();
    expect(enter.defaultPrevented).toBe(false);
  });

  it("ne vole pas la saisie : un scan dans un champ de texte reste dans le champ", () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);

    const enter = scan(screen.getByLabelText("Recherche"), "6001234567890", 10);

    expect(onScan).not.toHaveBeenCalled();
    expect(enter.defaultPrevented).toBe(false);
  });

  it("ne fait rien quand il est désactivé", () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} enabled={false} />);

    scan(document.body, "6001234567890", 10);

    expect(onScan).not.toHaveBeenCalled();
  });

  it("utilise toujours la dernière fonction, et s'arrête au démontage", () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<Harness onScan={first} />);
    view.rerender(<Harness onScan={second} />);

    scan(document.body, "6001111111111", 10);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith("6001111111111");

    view.unmount();
    clock += 1000;
    scan(document.body, "6002222222222", 10);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("deux scans de suite donnent deux codes", () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);

    scan(document.body, "6001111111111", 10);
    clock += 1000;
    scan(document.body, "6002222222222", 10);

    expect(onScan.mock.calls.map(([code]) => code)).toEqual([
      "6001111111111",
      "6002222222222",
    ]);
  });
});
