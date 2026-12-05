import {
  Droplet,
  GlassWater,
  Hammer,
  Package,
  Soup,
  Sparkles,
  SprayCan,
} from "lucide-react";
import { normalizeText } from "@/lib/text/normalize-name";
import { cn } from "@/lib/utils";

const TONES = [
  "bg-cat-1 text-cat-1-fg",
  "bg-cat-2 text-cat-2-fg",
  "bg-cat-3 text-cat-3-fg",
  "bg-cat-4 text-cat-4-fg",
  "bg-cat-5 text-cat-5-fg",
  "bg-cat-6 text-cat-6-fg",
] as const;

/** Teintes du design par catégorie de base ; les autres catégories gardent une teinte stable. */
const NAMED_TONES: readonly [string, number][] = [
  ["alimentation", 0],
  ["boisson", 1],
  ["hygiene", 2],
  ["entretien", 3],
  ["quincaillerie", 4],
  ["divers", 5],
];

/** Une teinte par catégorie : celle du design pour les catégories de base, sinon stable (la même catégorie a toujours la même couleur). */
function toneOf(categoryId: string, categoryName: string | null): string {
  const normalized = categoryName === null ? "" : normalizeText(categoryName);
  const named = NAMED_TONES.find(([key]) => normalized.includes(key));
  if (named !== undefined) return TONES[named[1]] ?? TONES[0];
  let hash = 0;
  for (const char of categoryId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length] ?? TONES[0];
}

/** Icône d'une catégorie d'après son nom (« Boissons », « Hygiène »…), sinon un colis. */
function CategoryIcon({ name, className }: { name: string | null; className: string }) {
  const normalized = name === null ? "" : normalizeText(name);
  if (normalized.includes("alimentation")) return <Soup className={className} />;
  if (normalized.includes("boisson")) return <GlassWater className={className} />;
  if (normalized.includes("hygiene")) return <Droplet className={className} />;
  if (normalized.includes("entretien")) return <SprayCan className={className} />;
  if (normalized.includes("quincaillerie")) return <Hammer className={className} />;
  if (normalized.includes("divers")) return <Sparkles className={className} />;
  return <Package className={className} />;
}

/**
 * Pastille carrée aux couleurs de la catégorie du produit. Sans catégorie, elle
 * est neutre.
 */
export function CategoryTile({
  categoryId,
  categoryName,
  imageUrl = null,
  className,
  iconClassName = "size-5",
}: {
  categoryId: string | null;
  categoryName: string | null;
  /** Image du produit : si elle existe, elle remplace l'icône de la catégorie. */
  imageUrl?: string | null;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden",
        categoryId === null
          ? "bg-muted text-foreground"
          : toneOf(categoryId, categoryName),
        className,
      )}
    >
      {imageUrl !== null ? (
        // eslint-disable-next-line @next/next/no-img-element -- petite image du catalogue, fichier statique ou adresse libre
        <img src={imageUrl} alt="" loading="lazy" className="size-full object-contain" />
      ) : (
        <CategoryIcon name={categoryName} className={iconClassName} />
      )}
    </span>
  );
}
