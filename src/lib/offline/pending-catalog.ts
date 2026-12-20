import * as z from "zod";
import { unitPriceFromPackaging } from "@/lib/domain/packaging";
import { packagingLines } from "./catalog-effects";
import { getDb, type LocalProduct, type OutboxOperation } from "./db";

/**
 * Produits, catégories, unités, fournisseurs et fiches clients créés ou modifiés sans Internet,
 * ajoutés aux réponses de lecture tant qu'ils ne sont pas partis vers le serveur.
 */
type Row = Record<string, unknown> & { id: string };

const rowSchema = z.looseObject({ id: z.string() });
const listSchema = z.looseObject({ data: z.array(rowSchema) });
const oneSchema = z.looseObject({ data: rowSchema });
const fieldsSchema = z.looseObject({});

function waiting(): Promise<OutboxOperation[]> {
  return getDb()
    .outbox.where("status")
    .anyOf("pending", "sending", "error")
    .sortBy("seq");
}

function fields(op: OutboxOperation): Record<string, unknown> {
  const parsed = fieldsSchema.safeParse(op.payload);
  if (!parsed.success) return {};
  const rest: Record<string, unknown> = { ...parsed.data };
  delete rest["avant"];
  return rest;
}

async function productFields(
  changes: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { categoryId, supplierId, ...rest } = changes;
  delete rest["unitId"];
  const out: Record<string, unknown> = { ...rest, enAttente: true };
  if (supplierId !== undefined) out["fournisseurId"] = supplierId;
  if (categoryId === null) out["categorie"] = null;
  if (typeof categoryId === "string") {
    const category = await getDb().categories.get(categoryId);
    out["categorie"] = { id: categoryId, nom: category?.nom ?? "" };
  }
  return out;
}

async function newProduct(local: LocalProduct): Promise<Row> {
  const db = getDb();
  const [unit, category, stock] = await Promise.all([
    db.units.get(local.unitId),
    local.categoryId === null ? undefined : db.categories.get(local.categoryId),
    db.stock.get(local.id),
  ]);
  const quantite = stock?.quantite ?? 0;
  return {
    id: local.id,
    nom: local.nom,
    unite: { id: local.unitId, nom: unit?.nom ?? "", decimale: unit?.decimale ?? false },
    categorie: category === undefined ? null : { id: category.id, nom: category.nom },
    fournisseurId: local.supplierId,
    prixVente: local.prixVente,
    prixMin: local.prixMin ?? null,
    prixGros: local.prixGros ?? null,
    prixMinGros: local.prixMinGros ?? null,
    ...(local.prixAchat === undefined ? {} : { prixAchat: local.prixAchat }),
    seuilAlerte: local.seuilAlerte,
    datePeremption: null,
    codeBarres: local.codeBarres,
    imageUrl: local.imageUrl ?? null,
    codeInterne: false,
    actif: local.actif,
    stock: quantite,
    etatStock: quantite < 0 ? "NEGATIF" : quantite === 0 ? "EPUISE" : "NORMAL",
    createdAt: local.createdAt ?? "",
    enAttente: true,
  };
}

function newSupplier(op: OutboxOperation): Row {
  return {
    contact: null,
    telephone: null,
    quartier: null,
    adresse: null,
    email: null,
    ...fields(op),
    id: op.entityId,
    actif: true,
    dette: 0,
    achats: 0,
    createdAt: op.occurredAt,
    enAttente: true,
  };
}

function newCustomer(op: OutboxOperation): Row {
  return {
    telephone: null,
    quartier: null,
    adresse: null,
    observations: null,
    ...fields(op),
    id: op.entityId,
    actif: true,
    dette: 0,
    ventes: 0,
    createdAt: op.occurredAt,
    enAttente: true,
  };
}

/** Les lignes avec les modifications en attente par-dessus. */
async function patched(
  rows: Row[],
  ops: OutboxOperation[],
  type: OutboxOperation["type"],
  shape: (changes: Record<string, unknown>) => Promise<Record<string, unknown>>,
): Promise<Row[]> {
  const changes = new Map<string, Record<string, unknown>>();
  for (const op of ops) {
    if (op.type !== type) continue;
    changes.set(op.entityId, {
      ...changes.get(op.entityId),
      ...(await shape(fields(op))),
    });
  }
  return changes.size === 0
    ? rows
    : rows.map((row) => {
        const extra = changes.get(row.id);
        return extra === undefined ? row : { ...row, ...extra, id: row.id };
      });
}

const contactFields = (changes: Record<string, unknown>) =>
  Promise.resolve({ ...changes, enAttente: true });

interface Listed {
  create: OutboxOperation["type"];
  update: OutboxOperation["type"];
  shape: (changes: Record<string, unknown>) => Promise<Record<string, unknown>>;
  build: (op: OutboxOperation) => Promise<Row | null>;
}

const LISTED: Readonly<Record<string, Listed>> = {
  "/products": {
    create: "product.create",
    update: "product.update",
    shape: productFields,
    build: async (op) => {
      const local = await getDb().products.get(op.entityId);
      return local === undefined ? null : newProduct(local);
    },
  },
  "/suppliers": {
    create: "supplier.create",
    update: "supplier.update",
    shape: contactFields,
    build: (op) => Promise.resolve(newSupplier(op)),
  },
  "/customers": {
    create: "customer.create",
    update: "customer.update",
    shape: contactFields,
    build: (op) => Promise.resolve(newCustomer(op)),
  },
};

function matches(row: Row, query: URLSearchParams): boolean {
  const search = (query.get("search") ?? "").trim().toLowerCase();
  if (
    search !== "" &&
    !String(row["nom"] ?? "")
      .toLowerCase()
      .includes(search)
  )
    return false;
  if (query.get("avecDette") === "true" || query.has("etatStock")) return false;
  if (query.get("actif") === "false" || query.get("sansFournisseur") === "true")
    return false;
  const category = query.get("categoryId");
  if (category !== null) {
    const own = z.object({ id: z.string() }).safeParse(row["categorie"]);
    if (!own.success || own.data.id !== category) return false;
  }
  return !query.has("supplierId");
}

async function listOf(
  path: string,
  entity: Listed,
  query: URLSearchParams,
  payload: unknown,
): Promise<unknown> {
  const parsed = listSchema.safeParse(payload);
  if (!parsed.success) return payload;
  const ops = await waiting();
  if (ops.length === 0) return payload;
  let rows = await patched(parsed.data.data, ops, entity.update, entity.shape);
  if (Number(query.get("page") ?? 1) === 1) {
    const present = new Set(rows.map((row) => row.id));
    const created: Row[] = [];
    for (const op of ops) {
      if (op.type !== entity.create || present.has(op.entityId)) continue;
      const built = await entity.build(op);
      if (built === null) continue;
      const [row] = await patched([built], ops, entity.update, entity.shape);
      if (row !== undefined && matches(row, query)) created.push(row);
    }
    // Les clients créés sans réseau sont déjà ajoutés par `pending-overlay` (avec leur dette).
    if (path !== "/customers") rows = [...created, ...rows];
  }
  return { ...parsed.data, data: rows };
}

async function namedList(kind: "category" | "unit", payload: unknown): Promise<unknown> {
  const parsed = listSchema.safeParse(payload);
  if (!parsed.success) return payload;
  const ops = await waiting();
  let rows: Row[] = parsed.data.data;
  for (const op of ops) {
    if (op.type !== `${kind}.create` || rows.some((row) => row.id === op.entityId))
      continue;
    const extra = kind === "unit" ? { code: "", decimale: false } : { produits: 0 };
    rows = [...rows, { nom: "", ...extra, ...fields(op), id: op.entityId, actif: true }];
  }
  if (kind === "category")
    rows = await patched(rows, ops, "category.update", (c) => Promise.resolve(c));
  return { ...parsed.data, data: rows };
}

async function packagingsOf(id: string): Promise<unknown[] | null> {
  const ops = await waiting();
  const last = ops
    .filter((op) => op.type === "product.packagings" && op.entityId === id)
    .at(-1);
  if (last === undefined) return null;
  return packagingLines.parse(last.payload).conditionnements.map((line) => ({
    id: line.id ?? line.nouvelId ?? "",
    nom: line.nom,
    quantiteBase: line.quantiteBase,
    prixVente: line.prixVente ?? null,
    prixMin: line.prixMin ?? null,
    prixGros: line.prixGros ?? null,
    prixMinGros: line.prixMinGros ?? null,
    prixParUnite:
      line.prixVente == null
        ? null
        : unitPriceFromPackaging(line.prixVente, line.quantiteBase),
    codeBarres: line.codeBarres ?? null,
  }));
}

/** La réponse de lecture d'une fiche ou d'une liste, avec ce qui attend d'être envoyé. */
export async function withPendingCatalog(
  path: string,
  query: URLSearchParams,
  payload: unknown,
): Promise<unknown> {
  if (path === "/categories") return namedList("category", payload);
  if (path === "/units") return namedList("unit", payload);
  const list = LISTED[path];
  if (list !== undefined) return listOf(path, list, query, payload);

  const packaging = /^\/products\/([^/]+)\/packagings$/.exec(path)?.[1];
  if (packaging !== undefined) {
    const lines = await packagingsOf(packaging);
    return lines === null ? payload : { success: true, data: lines };
  }
  const detail = /^(\/products|\/suppliers|\/customers)\/([^/]+)$/.exec(path);
  const entity = LISTED[detail?.[1] ?? ""];
  if (entity === undefined) return payload;
  const parsed = oneSchema.safeParse(payload);
  if (!parsed.success) return payload;
  const [row] = await patched(
    [parsed.data.data],
    await waiting(),
    entity.update,
    entity.shape,
  );
  return { ...parsed.data, data: row };
}

const answer = (data: unknown, meta?: object) => ({
  payload: { success: true, data, ...(meta === undefined ? {} : { meta }) },
});
const EMPTY_PAGE = { page: 1, limit: 20, total: 0, totalPages: 1 };

/** La réponse pour une fiche que seul cet appareil connaît : créée sans Internet, pas encore envoyée. */
export async function answerFromPendingCatalog(
  key: string,
): Promise<{ payload: unknown } | null> {
  try {
    const [path = "", search = ""] = key.split("?");
    const query = new URLSearchParams(search);
    const ops = await waiting();
    const created = (type: string, id: string | null | undefined) =>
      ops.find((op) => op.type === type && op.entityId === id);

    if (path === "/purchases" && created("supplier.create", query.get("supplierId")))
      return answer([], EMPTY_PAGE);
    const sub = /^\/products\/([^/]+)\/packagings$/.exec(path)?.[1];
    if (sub !== undefined && created("product.create", sub))
      return answer((await packagingsOf(sub)) ?? []);
    const detail = /^(\/products|\/suppliers|\/customers)\/([^/]+)$/.exec(path);
    const entity = LISTED[detail?.[1] ?? ""];
    if (detail === null || entity === undefined) return null;
    const op = created(entity.create, detail[2]);
    if (op === undefined) return null;
    const built = await entity.build(op);
    if (built === null) return null;
    return answer(
      detail[1] === "/customers"
        ? { ...built, ventesRecentes: [], paiements: [] }
        : built,
    );
  } catch {
    return null;
  }
}
