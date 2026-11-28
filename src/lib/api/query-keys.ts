/**
 * Fabrique centrale des clés TanStack Query (règle SmartSMS).
 *
 * Interdit d'écrire un tableau de clé à la main dans un composant : c'est la
 * première cause de cache qui ne se rafraîchit pas. La hiérarchie permet
 * d'invalider par niveau (`keys.users.all` invalide listes et détails).
 */
type Filters = Record<string, unknown>;

export const keys = {
  auth: {
    me: () => ["auth", "me"] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters: Filters) => [...keys.users.all, "list", filters] as const,
  },
  categories: {
    all: ["categories"] as const,
    list: () => [...keys.categories.all, "list"] as const,
  },
  devices: {
    all: ["devices"] as const,
  },
  boutique: {
    current: () => ["boutique"] as const,
  },
};
