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
    sessions: () => ["auth", "sessions"] as const,
    recoveryEmail: () => ["auth", "recovery-email"] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters: Filters) => [...keys.users.all, "list", filters] as const,
  },
  categories: {
    all: ["categories"] as const,
    list: () => [...keys.categories.all, "list"] as const,
  },
  units: {
    all: ["units"] as const,
    list: () => [...keys.units.all, "list"] as const,
  },
  products: {
    all: ["products"] as const,
    list: (filters: Filters) => [...keys.products.all, "list", filters] as const,
    detail: (id: string) => [...keys.products.all, "detail", id] as const,
    packagings: (id: string) => [...keys.products.all, "packagings", id] as const,
  },
  quickAdd: {
    all: ["quick-add"] as const,
    settings: () => [...keys.quickAdd.all, "settings"] as const,
    toComplete: (filters: Filters) =>
      [...keys.quickAdd.all, "to-complete", filters] as const,
  },
  stock: {
    all: ["stock"] as const,
    movements: (filters: Filters) => [...keys.stock.all, "movements", filters] as const,
    movement: (id: string) => [...keys.stock.all, "movement", id] as const,
    users: () => [...keys.stock.all, "users"] as const,
    products: (filters: Filters) => [...keys.stock.all, "products", filters] as const,
    product: (id: string) => [...keys.stock.all, "product", id] as const,
    summary: () => [...keys.stock.all, "summary"] as const,
    alerts: () => [...keys.stock.all, "alerts"] as const,
    list: (filters: Filters) => [...keys.stock.all, "list", filters] as const,
    reorder: (filters: Filters) => [...keys.stock.all, "reorder", filters] as const,
  },
  suppliers: {
    all: ["suppliers"] as const,
    list: (filters: Filters) => [...keys.suppliers.all, "list", filters] as const,
    detail: (id: string) => [...keys.suppliers.all, "detail", id] as const,
    summary: () => [...keys.suppliers.all, "summary"] as const,
    phone: (digits: string) => [...keys.suppliers.all, "phone", digits] as const,
    choices: () => [...keys.suppliers.all, "choices"] as const,
    purchases: (id: string) => [...keys.suppliers.all, "purchases", id] as const,
  },
  sales: {
    all: ["sales"] as const,
    list: (filters: Filters) => [...keys.sales.all, "list", filters] as const,
    summary: (filters: Filters) => [...keys.sales.all, "summary", filters] as const,
    detail: (id: string) => [...keys.sales.all, "detail", id] as const,
    sellers: () => [...keys.sales.all, "sellers"] as const,
  },
  anomalies: {
    all: ["anomalies"] as const,
    list: (filters: Filters) => [...keys.anomalies.all, "list", filters] as const,
    summary: () => [...keys.anomalies.all, "summary"] as const,
  },
  expenses: {
    all: ["expenses"] as const,
    list: (filters: Filters) => [...keys.expenses.all, "list", filters] as const,
    summary: (filters: Filters) => [...keys.expenses.all, "summary", filters] as const,
    detail: (id: string) => [...keys.expenses.all, "detail", id] as const,
    categories: () => [...keys.expenses.all, "categories"] as const,
  },
  reports: {
    all: ["reports"] as const,
    dashboard: () => [...keys.reports.all, "dashboard"] as const,
    sales: (filters: Filters) => [...keys.reports.all, "sales", filters] as const,
    top: (filters: Filters) => [...keys.reports.all, "top", filters] as const,
    prices: (filters: Filters) => [...keys.reports.all, "prices", filters] as const,
    stock: (filters: Filters) => [...keys.reports.all, "stock", filters] as const,
    expenses: (filters: Filters) => [...keys.reports.all, "expenses", filters] as const,
    debts: () => [...keys.reports.all, "debts"] as const,
  },
  customers: {
    all: ["customers"] as const,
    list: (filters: Filters) => [...keys.customers.all, "list", filters] as const,
    detail: (id: string) => [...keys.customers.all, "detail", id] as const,
    summary: () => [...keys.customers.all, "summary"] as const,
    phone: (digits: string) => [...keys.customers.all, "phone", digits] as const,
  },
  purchases: {
    all: ["purchases"] as const,
    list: (filters: Filters) => [...keys.purchases.all, "list", filters] as const,
    detail: (id: string) => [...keys.purchases.all, "detail", id] as const,
    products: (filters: Filters) => [...keys.purchases.all, "products", filters] as const,
    suppliers: () => [...keys.purchases.all, "suppliers"] as const,
    editDrafts: (id: string, lines: number) =>
      [...keys.purchases.all, "edit", id, lines] as const,
    prefill: (lines: readonly string[]) =>
      [...keys.purchases.all, "prefill", lines] as const,
  },
  inventories: {
    all: ["inventories"] as const,
    list: (filters: Filters) => [...keys.inventories.all, "list", filters] as const,
    detail: (id: string) => [...keys.inventories.all, "detail", id] as const,
  },
  devices: {
    all: ["devices"] as const,
  },
  boutique: {
    current: () => ["boutique"] as const,
    /** La fiche complète des Réglages (le reçu n'en lit que nom, adresse, téléphone). */
    settings: () => ["boutique", "settings"] as const,
  },
};
