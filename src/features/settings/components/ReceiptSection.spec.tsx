import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { boutiqueFixture } from "../lib/fixtures";
import { ReceiptSection } from "./ReceiptSection";

const preview = (
  boutique: { nom: string },
  values: { recuAfficheQr: boolean; recuLargeurMm: number; messageRecu: string },
) => (
  <p data-testid="apercu">
    {boutique.nom}|qr:{String(values.recuAfficheQr)}|{values.recuLargeurMm}|
    {values.messageRecu}
  </p>
);

vi.mock("@/lib/auth/use-current-user", async () => {
  const { adminFixture } = await import("../lib/fixtures");
  return { useCurrentUser: () => ({ data: adminFixture }) };
});

describe("ReceiptSection", () => {
  it("l'aperçu suit les réglages en direct, avant tout enregistrement", async () => {
    const user = userEvent.setup();
    stubApi({ "GET /api/boutique": boutiqueFixture });
    renderWithProviders(<ReceiptSection renderPreview={preview} />);

    expect(await screen.findByTestId("apercu")).toHaveTextContent("qr:true|80|");
    await user.click(screen.getByRole("switch", { name: "QR code" }));
    await user.click(screen.getByRole("radio", { name: "58 mm" }));
    await user.type(screen.getByLabelText("Message en bas du reçu"), "Merci");

    expect(screen.getByTestId("apercu")).toHaveTextContent("qr:false|58|Merci");
  });

  it("enregistre les changements du reçu, et eux seuls", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/boutique": boutiqueFixture,
      "PATCH /api/boutique": { ...boutiqueFixture, recuLargeurMm: 58 },
    });
    renderWithProviders(<ReceiptSection renderPreview={preview} />);

    await user.click(await screen.findByRole("radio", { name: "58 mm" }));
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
        recuLargeurMm: 58,
      }),
    );
  });
});
