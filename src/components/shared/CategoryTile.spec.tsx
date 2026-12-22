import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryTile } from "./CategoryTile";

const photos = (container: HTMLElement) => container.querySelectorAll("img");

describe("CategoryTile", () => {
  it("sans photo : l'icône de la catégorie, aucune image", () => {
    const { container } = render(
      <CategoryTile categoryId="c1" categoryName="Boissons" className="size-10" />,
    );
    expect(photos(container)).toHaveLength(0);
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("avec photo : la photo entière (sans rognage) sur son propre flou", () => {
    const { container } = render(
      <CategoryTile
        categoryId={null}
        categoryName={null}
        imageUrl="data:image/webp;base64,AAAA"
      />,
    );
    const [backdrop, front] = Array.from(photos(container));
    expect(front).toHaveClass("object-contain");
    expect(backdrop).toHaveClass("object-cover", "blur-lg");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("une photo qui ne s'ouvre pas : retour à l'icône, pas de case cassée", () => {
    const { container } = render(
      <CategoryTile categoryId="c1" categoryName="Boissons" imageUrl="/absente.webp" />,
    );
    fireEvent.error(photos(container)[1] as HTMLImageElement);
    expect(photos(container)).toHaveLength(0);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
