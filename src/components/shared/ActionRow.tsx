import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Rangée de boutons d'action. Sur téléphone, ils s'empilent sur toute la largeur (le bouton
 * principal en premier dans le code, donc en haut). Dès la tablette :
 * - `end` : boutons de largeur naturelle, groupés à droite, le principal tout à droite ;
 * - `split` : deux boutons de même largeur côte à côte.
 */
export function ActionRow({
  children,
  layout = "end",
  className,
}: {
  children: ReactNode;
  layout?: "end" | "split";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2.5",
        layout === "end"
          ? "md:flex-row-reverse md:items-center md:justify-start md:[&>*]:w-auto md:[&>*]:min-w-44"
          : "md:grid md:grid-cols-2 md:[&>*]:w-full md:[&>*:only-child]:col-span-2",
        className,
      )}
    >
      {children}
    </div>
  );
}
