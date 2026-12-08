import { Plus } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes } from "react";

type AddButtonProps = { label: string } & (
  { href: string } | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
);

const STYLE =
  "press flex size-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50 md:w-auto md:px-5";

/** Bouton d'ajout d'un en-tête : « + » rond sur téléphone, « + Libellé » dès la tablette. */
export function AddButton({ label, ...props }: AddButtonProps) {
  const content = (
    <>
      <Plus className="size-5" aria-hidden />
      <span className="max-md:sr-only">{label}</span>
    </>
  );
  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={STYLE}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={STYLE} {...props}>
      {content}
    </button>
  );
}
