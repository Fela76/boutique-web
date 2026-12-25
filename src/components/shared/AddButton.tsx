import { Plus } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes } from "react";

type AddButtonProps = {
  label: string;
  /** Libellé court pour la tablette, où la place est comptée ; l'ordinateur garde le libellé entier. */
  tabletLabel?: string;
} & ({ href: string } | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>));

const STYLE =
  "press flex size-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50 md:w-auto md:px-5";

/** Bouton d'ajout d'un en-tête : « + » rond sur téléphone, « + Libellé » dès la tablette. */
export function AddButton({ label, tabletLabel, ...props }: AddButtonProps) {
  const content =
    tabletLabel === undefined ? (
      <>
        <Plus className="size-5" aria-hidden />
        <span className="max-md:sr-only">{label}</span>
      </>
    ) : (
      <>
        <Plus className="size-5" aria-hidden />
        <span aria-hidden className="max-md:hidden xl:hidden">
          {tabletLabel}
        </span>
        <span aria-hidden className="max-xl:hidden">
          {label}
        </span>
      </>
    );
  const named = tabletLabel === undefined ? {} : { "aria-label": label };
  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={STYLE} {...named}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={STYLE} {...named} {...props}>
      {content}
    </button>
  );
}
