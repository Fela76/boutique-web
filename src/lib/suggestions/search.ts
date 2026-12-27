import { normalizeText } from "@/lib/text/normalize-name";
import { ELECTRONIQUE_SUGGESTIONS } from "./electronique";

/** Le nombre maximal de suggestions montrées sous le champ. */
export const MAX_SUGGESTIONS = 6;
/** Il faut au moins deux lettres pour chercher. */
export const MIN_LETTERS = 2;

/** Un nom proposé : celui d'un produit déjà créé, ou un article courant du fichier de suggestions. */
export interface NameSuggestion {
  nom: string;
  /** Nom de la catégorie à remplir avec le nom ; `null` si on ne la connaît pas. */
  categorie: string | null;
  /** Vrai : un produit de la boutique porte déjà ce nom. */
  existing: boolean;
}

/** Un produit déjà créé dans la boutique, avec sa catégorie. */
export interface ExistingName {
  nom: string;
  categorie: string | null;
}

interface Indexed {
  nom: string;
  categorie: string;
  key: string;
}

/** Les articles du fichier, avec leur nom normalisé calculé une seule fois. */
let catalog: readonly Indexed[] | null = null;
function indexedCatalog(): readonly Indexed[] {
  catalog ??= ELECTRONIQUE_SUGGESTIONS.map((item) => ({
    nom: item.nom,
    categorie: item.categorie,
    key: normalizeText(item.nom),
  }));
  return catalog;
}

/** 0 : le nom commence par la saisie ; 1 : chaque mot tapé commence un mot du nom ; 2 : il le contient seulement. */
function rank(key: string, typed: string, tokens: readonly string[]): number {
  if (key.startsWith(typed)) return 0;
  const words = key.split(" ");
  return tokens.every((token) => words.some((word) => word.startsWith(token))) ? 1 : 2;
}

/**
 * Les noms à proposer pour ce qui est tapé : sans accent ni majuscule, sur n'importe quel mot du nom
 * (« sams » trouve « Chargeur Samsung 25 W »). Les produits déjà créés passent en premier ; un article
 * du fichier au même nom qu'un produit existant n'est pas répété. Rien sous deux lettres.
 */
export function searchSuggestions(
  text: string,
  existing: readonly ExistingName[] = [],
  limit: number = MAX_SUGGESTIONS,
): NameSuggestion[] {
  const typed = normalizeText(text);
  if (typed.length < MIN_LETTERS) return [];
  const tokens = typed.split(" ");

  const known = new Set<string>();
  const result: NameSuggestion[] = [];
  for (const item of existing) {
    const key = normalizeText(item.nom);
    if (known.has(key)) continue;
    known.add(key);
    result.push({ nom: item.nom, categorie: item.categorie, existing: true });
  }

  const matches = indexedCatalog()
    .filter((item) => !known.has(item.key) && tokens.every((t) => item.key.includes(t)))
    .map((item, order) => ({ item, order, score: rank(item.key, typed, tokens) }))
    .sort((a, b) => a.score - b.score || a.order - b.order);
  for (const { item } of matches) {
    result.push({ nom: item.nom, categorie: item.categorie, existing: false });
  }
  return result.slice(0, limit);
}

/**
 * L'identifiant de la catégorie de ce nom dans la boutique, ou `null` : elle n'existe pas, elle est
 * désactivée (jamais d'erreur : la catégorie reste simplement vide).
 */
export function categoryIdFor(
  name: string | null,
  categories: readonly { id: string; nom: string; actif: boolean }[],
): string | null {
  if (name === null) return null;
  const wanted = normalizeText(name);
  return (
    categories.find(
      (category) => category.actif && normalizeText(category.nom) === wanted,
    )?.id ?? null
  );
}
