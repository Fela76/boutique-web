import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { ProductImageField } from "./ProductImageField";

describe("ProductImageField", () => {
  it("propose de prendre ou de choisir une image quand il n'y en a pas", () => {
    renderWithProviders(<ProductImageField value="" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Prendre une photo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choisir une image" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retirer" })).not.toBeInTheDocument();
  });

  it("permet de changer ou retirer l'image existante", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <ProductImageField value="data:image/jpeg;base64,AAAA" onChange={onChange} />,
    );
    expect(screen.getByRole("button", { name: "Changer l'image" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retirer" }));
    expect(onChange).toHaveBeenCalledWith("");
  });
});
