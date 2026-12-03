import { Store } from "lucide-react";

/** Logo « B » jaune de Boutik (menu latéral et rail). */
export function BrandMark() {
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-accent text-accent-foreground"
    >
      <Store className="size-5" />
    </span>
  );
}
