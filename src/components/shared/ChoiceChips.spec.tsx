import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChoiceChips } from "./ChoiceChips";

const options = [
  { value: "a", label: "Produit endommagé" },
  { value: "b", label: "Date dépassée" },
] as const;

describe("ChoiceChips", () => {
  it("montre un seul choix coché", () => {
    render(
      <ChoiceChips
        label="Motif"
        options={options}
        value="b"
        onChange={() => undefined}
      />,
    );

    expect(screen.getByRole("radio", { name: "Date dépassée" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Produit endommagé" })).not.toBeChecked();
    expect(screen.getByRole("radiogroup", { name: "Motif" })).toBeInTheDocument();
  });

  it("renvoie la valeur choisie", async () => {
    const onChange = vi.fn();
    render(
      <ChoiceChips label="Motif" options={options} value={null} onChange={onChange} />,
    );

    await userEvent.click(screen.getByRole("radio", { name: "Produit endommagé" }));

    expect(onChange).toHaveBeenCalledWith("a");
  });
});
