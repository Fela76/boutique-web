import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Les arrondis de `globals.css` : sans cette liste, deux arrondis resteraient côte à côte. */
const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ["tile", "field", "card", "modal"] } },
});

/** Fusion de classes Tailwind (convention shadcn/ui). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
