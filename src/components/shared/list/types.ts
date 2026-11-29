export interface FilterOption {
  value: string;
  label: string;
}

/** Un groupe de choix exclusifs dans la feuille « Filtres » (catégorie, état du stock…). */
export interface FilterGroup {
  id: string;
  label: string;
  options: readonly FilterOption[];
}

/** Valeur choisie par groupe ; `null` ou absent : pas de filtre. */
export type FilterValues = Readonly<Record<string, string | null | undefined>>;

export interface SortOption {
  value: string;
  label: string;
}

/** Nombre de groupes qui ont un choix. */
export function countActiveFilters(values: FilterValues): number {
  return Object.values(values).filter((value) => value !== null && value !== undefined)
    .length;
}
