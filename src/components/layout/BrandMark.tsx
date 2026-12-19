import { APP_INITIAL, APP_NAME } from "@/lib/app-info";

/** Logo de l'application (initiale du nom du logiciel, sur fond jaune) : menu latéral et rail. */
export function BrandMark() {
  return (
    <span
      aria-hidden
      title={APP_NAME}
      className="flex size-10 shrink-0 items-center justify-center rounded-field bg-accent text-[22px] font-extrabold leading-none text-accent-foreground"
    >
      {APP_INITIAL}
    </span>
  );
}
