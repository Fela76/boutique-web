import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { PaymentSheet, parsePaymentAmount } from "./PaymentSheet";

function setup(props: Partial<Parameters<typeof PaymentSheet>[0]> = {}) {
  const onSubmit = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <PaymentSheet
      open
      title="Payer l'achat ACH-0012"
      resteDu={600_000}
      pending={false}
      error={null}
      onSubmit={onSubmit}
      onClose={onClose}
      {...props}
    />,
  );
  return { onSubmit, onClose };
}

describe("parsePaymentAmount", () => {
  it("des chiffres, avec ou sans espaces", () => {
    expect(parsePaymentAmount("500 000")).toBe(500_000);
    expect(parsePaymentAmount("0")).toBe(0);
  });

  it("autre chose : rien", () => {
    expect(parsePaymentAmount("")).toBeNull();
    expect(parsePaymentAmount("12,5")).toBeNull();
    expect(parsePaymentAmount("-3")).toBeNull();
  });
});

describe("PaymentSheet", () => {
  it("annonce le reste dû", () => {
    setup();

    expect(screen.getByText(/Reste dû/).textContent?.replace(/\s/g, " ")).toBe(
      "Reste dû : 600 000 GNF",
    );
  });

  it("envoie le montant et le moyen choisis (espèces par défaut)", async () => {
    const { onSubmit } = setup();

    await userEvent.type(screen.getByLabelText("Montant payé (GNF)"), "400 000");
    await userEvent.click(screen.getByRole("radio", { name: "Orange Money" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect(onSubmit).toHaveBeenCalledWith(400_000, "ORANGE_MONEY");
  });

  it("« Tout payer » met le reste dû exact", async () => {
    const { onSubmit } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Tout payer" }));
    expect(screen.getByLabelText("Montant payé (GNF)")).toHaveValue("600000");
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect(onSubmit).toHaveBeenCalledWith(600_000, "ESPECES");
  });

  it("un montant vide ou nul n'est pas envoyé", async () => {
    const { onSubmit } = setup();

    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer le paiement" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Indiquez un montant.");

    await userEvent.type(screen.getByLabelText("Montant payé (GNF)"), "0");
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("plus que le reste dû est refusé avant l'envoi, avec le reste dû", async () => {
    const { onSubmit } = setup();

    await userEvent.type(screen.getByLabelText("Montant payé (GNF)"), "600001");
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect((await screen.findByRole("alert")).textContent?.replace(/\s/g, " ")).toContain(
      "dépasse le reste dû (600 000 GNF)",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("montre l'erreur du serveur", () => {
    setup({ error: "Impossible d'enregistrer le paiement." });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Impossible d'enregistrer le paiement.",
    );
  });

  it("pendant l'envoi, le bouton ne se clique pas deux fois", () => {
    setup({ pending: true });

    expect(screen.getByRole("button", { name: "Enregistrement…" })).toBeDisabled();
  });

  it("fermée : rien ne s'affiche", () => {
    setup({ open: false });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
