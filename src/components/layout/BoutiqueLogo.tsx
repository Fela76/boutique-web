import { cn } from "@/lib/utils";
import { BrandMark } from "./BrandMark";

/** Logo de la boutique, ou à défaut le logo de l'application. */
export function BoutiqueLogo({
  logoUrl,
  className,
}: {
  logoUrl: string | null | undefined;
  className?: string;
}) {
  if (logoUrl === null || logoUrl === undefined || logoUrl === "") return <BrandMark />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo de la boutique, déjà compressé
    <img
      src={logoUrl}
      alt=""
      className={cn("size-10 shrink-0 rounded-field object-cover", className)}
    />
  );
}
