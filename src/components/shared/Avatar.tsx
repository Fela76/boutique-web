import { cn } from "@/lib/utils";

/** Initiales : « Fodé Camara » → « FC ». */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase())
    .join("");
}

/** Photo de profil, ou les initiales sur fond de couleur quand il n'y en a pas. */
export function Avatar({
  name,
  photoUrl,
  className,
}: {
  name: string;
  photoUrl?: string | null | undefined;
  className?: string;
}) {
  if (photoUrl !== undefined && photoUrl !== null && photoUrl !== "") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photo servie par l'API, taille inconnue
      <img
        src={photoUrl}
        alt=""
        className={cn("size-20 shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-20 shrink-0 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
