import * as z from "zod";
import { getDb, type OutboxOperation } from "./db";
import { withPendingCatalog } from "./pending-catalog";
import { withPendingAdmin } from "./pending-admin";
import { withPendingExpenses } from "./pending-expenses";
import { withPendingInventories } from "./pending-inventories";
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

/** La réponse de lecture `key`, complétée par ce qui attend d'être envoyé. */
export async function withPending(key: string, payload: unknown): Promise<unknown> {
  try {
    const [path = "", search = ""] = key.split("?");
    const query = new URLSearchParams(search);
    payload = await withPendingCatalog(path, query, payload);
    if (path === "/customers") return await customersList(payload, query);
    payload = await withPendingExpenses(path, query, payload);
    payload = await withPendingAdmin(path, query, payload);
    payload = await withPendingInventories(path, query, payload);
    const customer = /^\/customers\/([^/]+)$/.exec(path)?.[1];
    if (customer !== undefined && customer !== "summary")
      return await customerDetail(customer, payload);
    return await withPendingStock(path, query, payload);
  } catch {
    // Stockage indisponible : la réponse telle quelle.
    return payload;
  }
}
