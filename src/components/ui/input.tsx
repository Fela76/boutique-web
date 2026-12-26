import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { guardAttrs, guardValue, type InputKind } from "@/lib/validation/guard";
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
  /**
   * Type de saisie : règle le clavier du téléphone, la longueur maximale et nettoie ce qui est tapé
   * ou collé (lettres dans un montant, « 12 000 GNF » → 12000…). Voir `lib/validation/guard`.
   */
  kind?: InputKind;
}

/** Champ du design, icône optionnelle à gauche ; un mot de passe a son bouton « œil ». */
export function Input({
  className,
  icon,
  variant = "form",
  kind,
  ...rawProps
}: InputProps) {
  const field = variant === "soft" ? SOFT : FORM;
  const props = kind === undefined ? rawProps : guarded(kind, rawProps);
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

/** Ajoute les attributs du type et nettoie la valeur AVANT que le formulaire ne la lise. */
function guarded(
  kind: InputKind,
  props: InputHTMLAttributes<HTMLInputElement>,
): InputHTMLAttributes<HTMLInputElement> {
  const { onChange, maxLength, ...rest } = props;
  return {
    ...guardAttrs(kind, maxLength),
    ...rest,
    onChange: (event) => {
      const cleaned = guardValue(kind, event.target.value, maxLength);
      if (cleaned !== event.target.value) {
        event.target.value = cleaned;
      }
      onChange?.(event);
    },
  };
}
