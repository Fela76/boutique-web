import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

const FIELD =
  "min-h-[52px] w-full rounded-[15px] bg-muted px-4 text-base font-medium text-foreground placeholder:text-subtle focus-visible:outline-2 focus-visible:outline-primary aria-invalid:outline-2 aria-invalid:outline-destructive";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Icône à gauche du champ (décorative : le libellé reste dans `aria-label` ou `<label>`). */
  icon?: ReactNode;
}

/** Champ du design : fond beige `muted`, 52 px, arrondi 15 px, sans bordure, icône optionnelle à gauche. */
export function Input({ className, icon, ...props }: InputProps) {
  if (icon === undefined) {
    return <input className={cn(FIELD, className)} {...props} />;
  }
  return (
    <span className="relative block w-full">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted-foreground"
      >
        {icon}
      </span>
      <input className={cn(FIELD, "pl-12", className)} {...props} />
    </span>
  );
}
