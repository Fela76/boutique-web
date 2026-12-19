import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noteAccountDisabled, resetAccountDisabled } from "@/lib/auth/account-disabled";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { AccountDisabledBanner } from "./AccountDisabledBanner";

const assign = vi.fn();

describe("compte désactivé pendant la session", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    assign.mockClear();
    vi.stubGlobal("location", { assign, pathname: "/stock" });
  });
  afterEach(() => {
    resetAccountDisabled();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("prévient tout de suite, compte 60 secondes, puis déconnecte vers la connexion", async () => {
    const api = stubApi({ "POST /api/logout": new Response(null, { status: 204 }) });
    renderWithProviders(<AccountDisabledBanner />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    act(() => noteAccountDisabled());
    expect(screen.getByRole("alert")).toHaveTextContent("Votre compte a été désactivé");
    expect(screen.getByRole("alert")).toHaveTextContent("dans 60 s");

    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(screen.getByRole("alert")).toHaveTextContent("dans 30 s");
    expect(assign).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(30_500));
    expect(api.calls.some((call) => call.url === "/api/logout")).toBe(true);
    expect(assign).toHaveBeenCalledWith("/connexion?desactive=1");
  });
});
