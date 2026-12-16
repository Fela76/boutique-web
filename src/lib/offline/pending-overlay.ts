import * as z from "zod";
import { getDb, type OutboxOperation } from "./db";
import { withPendingCatalog } from "./pending-catalog";
import { withPendingStock } from "./pending-stock";

/**
 * Ce qui a été fait sur l'appareil et n'est pas encore parti vers le serveur, ajouté aux réponses
 * de lecture : un remboursement baisse tout de suite la dette, une dépense apparaît tout de suite
 * dans la liste. Les lignes touchées portent `enAttente`, pour la petite horloge à l'écran.
 */
const paymentSchema = z.object({
  id: z.string(),
  montant: z.number(),
  moyen: z.string(),
  occurredAt: z.string(),
});
const expenseSchema = z.object({
  categoryId: z.string(),
  montant: z.number(),
  moyen: z.string(),
  date: z.string(),
  description: z.string().nullish(),
});

const customerSchema = z.looseObject({ id: z.string(), dette: z.number() });
type Customer = z.infer<typeof customerSchema>;

interface Debts {
  /** Variation de dette par client : crédits des ventes en attente, moins les remboursements. */
  delta: Map<string, number>;
  payments: Map<string, z.infer<typeof paymentSchema>[]>;
}

function waiting(): Promise<OutboxOperation[]> {
  return getDb().outbox.where("status").anyOf("pending", "sending", "error").toArray();
}

async function debts(ops: OutboxOperation[], known: ReadonlySet<string>): Promise<Debts> {
  const result: Debts = { delta: new Map(), payments: new Map() };
  const add = (id: string, amount: number) =>
    result.delta.set(id, (result.delta.get(id) ?? 0) + amount);
  for (const op of ops) {
    if (op.type === "customer.payment") {
      const parsed = paymentSchema.safeParse(op.payload);
      if (!parsed.success || known.has(parsed.data.id)) continue;
      add(op.entityId, -parsed.data.montant);
      result.payments.set(op.entityId, [
        ...(result.payments.get(op.entityId) ?? []),
        parsed.data,
      ]);
    } else if (op.type === "sale.create") {
      const sale = await getDb().sales.get(op.entityId);
      if (sale === undefined || sale.annulee !== undefined) continue;
      if (sale.customerId !== null && sale.resteDu > 0)
        add(sale.customerId, sale.resteDu);
    }
  }
  return result;
}

function withDebt(row: Customer, delta: number | undefined): Customer {
  return delta === undefined || delta === 0
    ? row
    : { ...row, dette: Math.max(0, row.dette + delta), enAttente: true };
}

function newCustomer(
  local: { id: string; nom: string; telephone: string | null },
  op: OutboxOperation,
): Customer {
  return {
    ...local,
    quartier: null,
    adresse: null,
    observations: null,
    actif: true,
    dette: 0,
    ventes: 0,
    createdAt: op.occurredAt,
    enAttente: true,
  };
}

async function customersList(payload: unknown, query: URLSearchParams) {
  const parsed = z.looseObject({ data: z.array(customerSchema) }).safeParse(payload);
  if (!parsed.success) return payload;
  const ops = await waiting();
  if (ops.length === 0) return payload;
  const { delta } = await debts(ops, new Set());
  const rows = parsed.data.data.map((row) => withDebt(row, delta.get(row.id)));
  if (Number(query.get("page") ?? 1) !== 1 || query.get("actif") === "false")
    return { ...parsed.data, data: rows };
  // Les clients créés sans réseau, en tête de la première page.
  const search = (query.get("search") ?? "").trim().toLowerCase();
  const present = new Set(rows.map((row) => row.id));
  const created: Customer[] = [];
  for (const op of ops) {
    if (op.type !== "customer.create" || present.has(op.entityId)) continue;
    const local = await getDb().customers.get(op.entityId);
    if (local === undefined || !local.nom.toLowerCase().includes(search)) continue;
    const row = withDebt(newCustomer(local, op), delta.get(local.id));
    if (query.get("avecDette") === "true" && row.dette <= 0) continue;
    created.push(row);
  }
  return { ...parsed.data, data: [...created, ...rows] };
}

async function customerDetail(id: string, payload: unknown) {
  const parsed = z
    .looseObject({
      data: customerSchema.extend({
        paiements: z.array(z.looseObject({ id: z.string() })),
      }),
    })
    .safeParse(payload);
  if (!parsed.success) return payload;
  const known = new Set(parsed.data.data.paiements.map((p) => p.id));
  const { delta, payments } = await debts(await waiting(), known);
  const extra = (payments.get(id) ?? []).map((p) => ({
    ...p,
    reference: null,
    enAttente: true,
  }));
  return {
    ...parsed.data,
    data: {
      ...withDebt(parsed.data.data, delta.get(id)),
      paiements: [...extra, ...parsed.data.data.paiements],
    },
  };
}

async function categoryName(id: string): Promise<string> {
  const entry = await getDb().reads.get("/expense-categories?");
  const parsed = z
    .object({ data: z.array(z.object({ id: z.string(), nom: z.string() })) })
    .safeParse(entry?.payload);
  const found = parsed.success ? parsed.data.data.find((c) => c.id === id) : undefined;
  return found?.nom ?? "—";
}

async function pendingExpenses(query: URLSearchParams) {
  const from = query.get("from");
  const to = query.get("to");
  const category = query.get("categoryId");
  if (query.has("search") || query.get("statut") === "ANNULEE") return [];
  const found = [];
  for (const op of await waiting()) {
    if (op.type !== "expense.create") continue;
    const parsed = expenseSchema.safeParse(op.payload);
    if (!parsed.success) continue;
    const e = parsed.data;
    if ((from !== null && e.date < from) || (to !== null && e.date > to)) continue;
    if (category !== null && e.categoryId !== category) continue;
    found.push({
      id: op.entityId,
      categoryId: e.categoryId,
      categorie: await categoryName(e.categoryId),
      montant: e.montant,
      moyen: e.moyen,
      date: e.date,
      description: e.description ?? null,
      creePar: "",
      annulation: null,
      createdAt: op.occurredAt,
      enAttente: true,
    });
  }
  return found;
}

async function expensesList(payload: unknown, query: URLSearchParams) {
  if (Number(query.get("page") ?? 1) !== 1) return payload;
  const parsed = z
    .looseObject({ data: z.array(z.looseObject({ id: z.string() })) })
    .safeParse(payload);
  if (!parsed.success) return payload;
  const present = new Set(parsed.data.data.map((row) => row.id));
  const extra = (await pendingExpenses(query)).filter((e) => !present.has(e.id));
  return extra.length === 0
    ? payload
    : { ...parsed.data, data: [...extra, ...parsed.data.data] };
}

const summarySchema = z.looseObject({
  data: z.looseObject({
    total: z.number(),
    nombre: z.number(),
    parCategorie: z.array(
      z.object({
        categoryId: z.string(),
        categorie: z.string(),
        total: z.number(),
        nombre: z.number(),
      }),
    ),
  }),
});

async function expensesSummary(payload: unknown, query: URLSearchParams) {
  const parsed = summarySchema.safeParse(payload);
  if (!parsed.success) return payload;
  const extra = await pendingExpenses(query);
  if (extra.length === 0) return payload;
  const summary = structuredClone(parsed.data);
  for (const expense of extra) {
    summary.data.total += expense.montant;
    summary.data.nombre += 1;
    const line = summary.data.parCategorie.find(
      (c) => c.categoryId === expense.categoryId,
    );
    if (line === undefined) {
      summary.data.parCategorie.push({
        categoryId: expense.categoryId,
        categorie: expense.categorie,
        total: expense.montant,
        nombre: 1,
      });
    } else {
      line.total += expense.montant;
      line.nombre += 1;
    }
  }
  return summary;
}

/** La réponse de lecture `key`, complétée par ce qui attend d'être envoyé. */
export async function withPending(key: string, payload: unknown): Promise<unknown> {
  try {
    const [path = "", search = ""] = key.split("?");
    const query = new URLSearchParams(search);
    payload = await withPendingCatalog(path, query, payload);
    if (path === "/customers") return await customersList(payload, query);
    if (path === "/expenses") return await expensesList(payload, query);
    if (path === "/expenses/summary") return await expensesSummary(payload, query);
    const customer = /^\/customers\/([^/]+)$/.exec(path)?.[1];
    if (customer !== undefined && customer !== "summary")
      return await customerDetail(customer, payload);
    return await withPendingStock(path, query, payload);
  } catch {
    // Stockage indisponible : la réponse telle quelle.
    return payload;
  }
}
