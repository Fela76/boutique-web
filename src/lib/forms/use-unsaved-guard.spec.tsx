/* eslint-disable @next/next/no-html-link-for-pages -- liens factices : le test simule un clic sur un lien interne */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useUnsavedGuard } from "./use-unsaved-guard";

function Page({ dirty }: { dirty: boolean }) {
  useUnsavedGuard(dirty, "Quitter ?");
  return (
    <a href="/accueil" onClick={(event) => event.preventDefault()}>
      Accueil
    </a>
  );
}

describe("useUnsavedGuard", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("demande confirmation pour quitter avec des changements, et laisse rester", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    const onClick = vi.fn();
    render(
      <>
        <a href="/accueil" onClick={onClick}>
          Accueil
        </a>
        <Page dirty />
      </>,
    );
    await userEvent.click(
      screen.getAllByRole("link", { name: "Accueil" })[0] as HTMLElement,
    );
    expect(confirm).toHaveBeenCalledWith("Quitter ?");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("ne dit rien quand rien n'a changé", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    render(<Page dirty={false} />);
    await userEvent.click(screen.getByRole("link", { name: "Accueil" }));
    expect(confirm).not.toHaveBeenCalled();
  });

  it("annonce la fermeture de la page quand il y a des changements", () => {
    render(<Page dirty />);
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
