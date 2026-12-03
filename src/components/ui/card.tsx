import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Carte du design : fond `card`, arrondi de 22 px, bordure fine, ombre très légère. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-card p-4 shadow-card",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-[17px] font-extrabold", className)} {...props} />;
}
