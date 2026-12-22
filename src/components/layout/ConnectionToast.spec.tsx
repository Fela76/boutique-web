import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/fr.json";
import { ConnectionToast } from "./ConnectionToast";

vi.mock("@/lib/offline/read-cache", () => ({ lastKeptAt: () => Promise.resolve(null) }));

function goOffline() {
  Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true });
  act(() => {
    window.dispatchEvent(new Event("offline"));
  });
}

describe("ConnectionToast", () => {
  afterEach(() => {
    sessionStorage.clear();
    Object.defineProperty(window.navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  it("ne reçoit jamais le toucher : il passe par-dessus Encaisser sans l'avaler", async () => {
    render(
      <NextIntlClientProvider locale="fr" messages={messages}>
        <ConnectionToast />
      </NextIntlClientProvider>,
    );
    goOffline();

    const message = await screen.findByText(/hors ligne/i);
    expect(message.closest("[role=status]")).toHaveClass("pointer-events-none");
    expect(message.closest("button")).toBeNull();
    // Rien à l'intérieur ne réactive le toucher.
    expect(document.querySelector("[role=status] .pointer-events-auto")).toBeNull();
  });
});
