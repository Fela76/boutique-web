import Dexie, { type EntityTable } from "dexie";

/**
 * Base locale IndexedDB (Dexie). Les écrans hors ligne lisent et écrivent ici ;
 * le moteur de synchronisation échange ensuite avec l'API (ADR-0005 de l'API).
 *
 * Étape 1 : schéma et file d'attente. Les tables métier sont remplies à partir
 * de l'étape 2 (catalogue) et 4 (ventes). Aucune base n'est encore en
 * production : la version 1 peut changer jusqu'à la première mise en service,
 * ensuite chaque changement passe par `this.version(n + 1)`.
 */

export interface LocalProduct {
  id: string;
  nom: string;
  categoryId: string | null;
  unitId: string;
  supplierId: string | null;
  /** Prix indicatif de l'unité de base ; `null` : le prix se fixe à la vente (RG-26). */
  prixVente: number | null;
  /** Prix sous lequel un vendeur ne vend pas ; absent sur les anciennes copies. */
  prixMin?: number | null;
  /** Tarif gros ; absent sur les anciennes copies (le prix détail s'applique). */
  prixMinGros?: number | null;
  /** Absent pour un vendeur : les coûts ne sont jamais copiés (SYN-04). */
  prixAchat?: number;
  coutRevient?: number;
  seuilAlerte: number;
  codeBarres: string | null;
  /** Image du produit (chemin ou adresse) ; absente sur les anciennes copies. */
  imageUrl?: string | null;
  actif: boolean;
  /** Date d'ajout (ISO) ; absente sur les anciennes copies. */
  createdAt?: string;
}

/** Unité de base (pièce, kg…). `decimale` autorise 2,5 (RG-17). */
export interface LocalUnit {
  id: string;
  nom: string;
  decimale: boolean;
  actif: boolean;
  /** Position d’affichage voulue par le profil de la boutique ; 0 ou absent : pas d’ordre. */
  ordre?: number;
}

/** Conditionnement d'un produit : Carton = 24 pièces (RG-21, ADR 0007 de l'API). */
export interface LocalPackaging {
  id: string;
  productId: string;
  nom: string;
  quantiteBase: number;
  /** Prix de gros ; null = quantiteBase × prix unitaire. */
  prixVente: number | null;
  /** Prix minimum ; null = quantiteBase × minimum de l'unité. Absent sur les anciennes copies. */
  prixMin?: number | null;
  /** Tarif gros ; absent sur les anciennes copies (le prix détail s'applique). */
  prixMinGros?: number | null;
  codeBarres: string | null;
  actif: boolean;
}

export interface LocalCategory {
  id: string;
  nom: string;
  actif: boolean;
}

export interface LocalStock {
  productId: string;
  quantite: number;
}

export interface LocalCustomer {
  id: string;
  nom: string;
  telephone: string | null;
}

/** Une vente faite sur cet appareil, gardée pour le reçu et « Mes ventes » même sans réseau. */
export interface LocalSale {
  /** Créé sur l'appareil : l'API s'en sert pour ne jamais enregistrer deux fois la même vente. */
  id: string;
  /** Numéro de reçu (« A1-000042 ») donné ici par le compteur de l'appareil, sans réseau. Absent : session sans appareil (reçu provisoire). */
  numero?: string;
  userId: string;
  occurredAt: string;
  customerId: string | null;
  customerNom: string | null;
  lignes: {
    productId: string;
    packagingId: string | null;
    nom: string;
    libelle: string;
    quantiteSaisie: number;
    quantite: number;
    prixUnitaire: number;
    totalLigne: number;
    /** Détail ou gros. Absent : vente d'avant les tarifs (ou du serveur sans tarif). */
    tarif?: "DETAIL" | "GROS" | null;
  }[];
  paiements: { moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO"; montant: number }[];
  sousTotal: number;
  remise: number;
  total: number;
  montantRegle: number;
  monnaieRendue: number;
  resteDu: number;
  /** Ce que le serveur dit avoir été remboursé sur cette vente (absent : vente locale). */
  rembourse?: number;
  /** Reste à payer aujourd'hui : `resteDu` moins `rembourse`. */
  resteActuel?: number;
  remboursements?: {
    le: string;
    montant: number;
    moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO";
  }[];
  /** Posé quand l'admin annule la vente sur cet appareil (SYN-11). */
  annulee?: { motif: string; le: string };
}

export type OperationType =
  | "sale.create"
  | "sale.cancel"
  | "customer.create"
  | "customer.payment"
  | "product.create"
  | "product.quick-create"
  | "stock.quick-add"
  | "product.update"
  | "product.packagings"
  | "customer.update"
  | "supplier.create"
  | "supplier.update"
  | "category.create"
  | "category.update"
  | "unit.create"
  | "stock.correction"
  | "stock.exit"
  | "expense.create"
  | "expense.update"
  | "expense.cancel"
  | "stock.reverse"
  | "inventory.record"
  | "inventory.count"
  | "inventory.uncount"
  | "inventory.validate"
  | "inventory.abandon"
  | "anomaly.resolve"
  | "boutique.update"
  | "purchase.create"
  | "purchase.receive"
  | "purchase.payment"
  | "supplier.payment";

/**
 * `error` : l'envoi a échoué (réseau, serveur) et sera retenté. `rejected` : le serveur a refusé
 * l'opération pour de bon ; elle reste ici, avec son motif, jusqu'à ce que l'admin la traite.
 */
export type OperationStatus = "pending" | "sending" | "error" | "rejected";

/** Une opération en attente d'envoi (format de `POST /sync/push`). */
export interface OutboxOperation {
  opId: string;
  type: OperationType;
  entityId: string;
  userId: string;
  deviceId: string;
  occurredAt: string;
  payload: unknown;
  /** Pour l'affichage en attendant l'envoi ; ne part jamais au serveur. */
  local?: unknown;
  status: OperationStatus;
  attempts: number;
  lastError: string | null;
  /** Ordre de création : les opérations partent dans cet ordre. */
  seq?: number;
}

/** La réponse d'une lecture de l'API, gardée pour l'afficher sans réseau (`read-cache.ts`). */
export interface KeptRead {
  key: string;
  payload: unknown;
  savedAt: number;
}

export interface MetaEntry {
  key: string;
  value: string;
}

export class BoutiqueDb extends Dexie {
  products!: EntityTable<LocalProduct, "id">;
  packagings!: EntityTable<LocalPackaging, "id">;
  units!: EntityTable<LocalUnit, "id">;
  categories!: EntityTable<LocalCategory, "id">;
  stock!: EntityTable<LocalStock, "productId">;
  customers!: EntityTable<LocalCustomer, "id">;
  sales!: EntityTable<LocalSale, "id">;
  outbox!: EntityTable<OutboxOperation, "seq">;
  meta!: EntityTable<MetaEntry, "key">;
  reads!: EntityTable<KeptRead, "key">;

  constructor(name = "boutique") {
    super(name);
    this.version(1).stores({
      products: "id, nom, codeBarres, categoryId",
      // Scanner le code d'un carton doit retrouver le conditionnement.
      packagings: "id, productId, codeBarres",
      units: "id",
      categories: "id, nom",
      stock: "productId",
      customers: "id, nom, telephone",
      outbox: "++seq, &opId, status",
      meta: "key",
    });
    // Ajout des ventes locales : aucun appareil ne perd sa file d'attente.
    this.version(2).stores({ sales: "id, occurredAt" });
    this.version(3).stores({ reads: "key, savedAt" });
  }
}

let instance: BoutiqueDb | null = null;

/** Base de l'appareil (créée à la première utilisation, côté navigateur). */
export function getDb(): BoutiqueDb {
  instance ??= new BoutiqueDb();
  return instance;
}
