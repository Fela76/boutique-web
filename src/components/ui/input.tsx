import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PasswordInput } from "./password-input";

const BASE =
  "w-full text-foreground placeholder:text-subtle focus-visible:outline-2 focus-visible:outline-primary aria-invalid:outline-2 aria-invalid:outline-destructive";
/** Champ de formulaire du design : fond carte, bordure fine, ombre douce, 52 px, arrondi 16 px, texte 16 px. */
const FORM = `${BASE} min-h-[52px] rounded-field border border-border bg-card px-4 text-[16px] shadow-card`;
/** Champ « doux » des écrans de connexion : fond beige, sans bordure, 54 px, arrondi 16 px. */
const SOFT = `${BASE} min-h-[54px] rounded-field bg-muted px-4 text-[17px] font-medium`;

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Icône à gauche du champ (décorative : le libellé reste dans `aria-label` ou `<label>`). */
  icon?: ReactNode;
  /** `soft` : champs de la connexion et du nouveau mot de passe. */
  variant?: "form" | "soft";
}

/** Champ du design, icône optionnelle à gauche ; un mot de passe a son bouton « œil ». */
export function Input({ className, icon, variant = "form", ...props }: InputProps) {
  const field = variant === "soft" ? SOFT : FORM;
  if (props.type === "password") {
    return <PasswordInput className={cn(field, className)} icon={icon} {...props} />;
  }
  if (icon === undefined) {
    return <input className={cn(field, className)} {...props} />;
  }
  return (
    <span className="relative block w-full">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted-foreground"
      >
        {icon}
      </span>
      <input className={cn(field, "pl-12", className)} {...props} />
    </span>
  );
}
