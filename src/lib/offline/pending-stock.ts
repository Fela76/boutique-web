import * as z from "zod";
import { getDb, type OutboxOperation } from "./db";
import { stockDeltas } from "./stock-effects";

/**
 * Achats, réceptions, paiements fournisseurs et sorties de stock pas encore envoyés, ajoutés aux
 * réponses de lecture : l'achat apparaît dans la liste, le reste dû baisse, le stock bouge. Ce qui
 * est touché porte `enAttente`, pour la petite horloge à l'écran.
 */
const METHODS = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const;

const summaryShape = {
  id: z.string(),
  paye: z.number(),
  resteDu: z.number(),
  totalMarchandise: z.number(),
  statutPaiement: z.string(),
  statutReception: z.string(),
};
const rowSchema = z.looseObject(summaryShape);
type Row = z.infer<typeof rowSchema>;

const detailSchema = z.looseObject({
  ...summaryShape,
  lignes: z.array(
    z.looseObject({ id: z.string(), quantite: z.number(), quantiteRecue: z.number() }),
  ),
  paiements: z.array(z.looseObject({})),
});
type Detail = z.infer<typeof detailSchema>;

const paymentSchema = z.object({ montant: z.number(), moyen: z.enum(METHODS) });
const createSchema = z.object({ detail: detailSchema });
const receiveSchema = z.object({
  lignes: z.array(z.object({ purchaseItemId: z.string(), quantite: z.number() })),
});
const payLocalSchema = z.object({ supplierId: z.string().nullable() });
const movementLocalSchema = z.object({ movement: z.looseObject({ id: z.string() }) });
const refSchema = z.looseObject({ id: z.string() });

function waiting(): Promise<OutboxOperation[]> {
  return getDb()
    .outbox.where("status")
    .anyOf("pending", "sending", "error")
    .sortBy("seq");
}

function paid<T extends Row>(row: T, montant: number): T {
  const paye = Math.min(row.totalMarchandise, row.paye + montant);
  const resteDu = Math.max(0, row.totalMarchandise - paye);
  return {
    ...row,
    paye,
    resteDu,
    statutPaiement: resteDu === 0 ? "PAYE" : paye === 0 ? "NON_PAYE" : "PARTIEL",
    enAttente: true,
  };
}

function withPayment(detail: Detail, op: OutboxOperation): Detail {
  const payment = paymentSchema.safeParse(op.payload);
  if (!payment.success) return detail;
  return {
    ...paid(detail, payment.data.montant),
    paiements: [
      ...detail.paiements,
      { id: op.opId, ...payment.data, occurredAt: op.occurredAt },
    ],
  };
}

function withReception(detail: Detail, op: OutboxOperation): Detail {
  const reception = receiveSchema.safeParse(op.local);
  if (!reception.success) return detail;
  const received = new Map(
    reception.data.lignes.map((l) => [l.purchaseItemId, l.quantite]),
  );
  const lignes = detail.lignes.map((l) => ({
    ...l,
    quantiteRecue: Math.min(l.quantite, l.quantiteRecue + (received.get(l.id) ?? 0)),
  }));
  return {
    ...detail,
    lignes,
    statutReception: lignes.every((l) => l.quantiteRecue >= l.quantite)
      ? "RECU"
      : "PARTIEL",
    enAttente: true,
  };
}

function applyToDetail(detail: Detail, ops: OutboxOperation[]): Detail {
  return ops.reduce((current, op) => {
    if (op.entityId !== detail.id) return current;
    if (op.type === "purchase.payment") return withPayment(current, op);
    if (op.type === "purchase.receive") return withReception(current, op);
    return current;
  }, detail);
}

/** Les achats créés sur l'appareil, tels qu'ils ont été saisis (sans leurs paiements ni réceptions). */
function created(ops: OutboxOperation[]): Detail[] {
  return ops.flatMap((op) => {
    if (op.type !== "purchase.create") return [];
    const parsed = createSchema.safeParse(op.local);
    return parsed.success ? [{ ...parsed.data.detail, enAttente: true }] : [];
  });
}

const listOf = <T extends z.ZodType>(row: T) => z.looseObject({ data: z.array(row) });
const firstPage = (query: URLSearchParams): boolean =>
  Number(query.get("page") ?? 1) === 1;

function matchesFilters(detail: Detail, query: URLSearchParams): boolean {
  const supplierId = query.get("supplierId");
  const supplier = refSchema.safeParse(detail["fournisseur"]);
  return (
    (supplierId === null || (supplier.success && supplier.data.id === supplierId)) &&
    (query.get("statutPaiement") ?? detail.statutPaiement) === detail.statutPaiement &&
    (query.get("statutReception") ?? detail.statutReception) === detail.statutReception
  );
}

function purchasesList(payload: unknown, query: URLSearchParams, ops: OutboxOperation[]) {
  const parsed = listOf(rowSchema).safeParse(payload);
  if (!parsed.success) return payload;
  const present = new Set(parsed.data.data.map((row) => row.id));
  const rows = parsed.data.data.map((row) =>
    ops.reduce((current, op) => {
      if (op.entityId !== row.id) return current;
      if (op.type === "purchase.receive") return { ...current, enAttente: true };
      const payment = paymentSchema.safeParse(op.payload);
      if (op.type === "purchase.payment" && payment.success)
        return paid(current, payment.data.montant);
      return current;
    }, row),
  );
  if (!firstPage(query) || query.has("search")) return { ...parsed.data, data: rows };
  const extra = created(ops)
    .map((d) => applyToDetail(d, ops))
    .filter((d) => !present.has(d.id) && matchesFilters(d, query))
    .reverse();
  return { ...parsed.data, data: [...extra, ...rows] };
}

function purchaseDetail(payload: unknown, ops: OutboxOperation[]) {
  const parsed = z.looseObject({ data: detailSchema }).safeParse(payload);
  if (!parsed.success) return payload;
  return { ...parsed.data, data: applyToDetail(parsed.data.data, ops) };
}

/** Variation de ce qu'on doit, par fournisseur : achats pas soldés, moins les paiements. */
function supplierDebts(ops: OutboxOperation[]): Map<string, number> {
  const delta = new Map<string, number>();
  const add = (id: string | null, amount: number) => {
    if (id !== null) delta.set(id, (delta.get(id) ?? 0) + amount);
  };
  for (const op of ops) {
    if (op.type === "purchase.create") {
      const parsed = createSchema.safeParse(op.local);
      if (!parsed.success) continue;
      const supplier = refSchema.safeParse(parsed.data.detail["fournisseur"]);
      if (supplier.success) add(supplier.data.id, parsed.data.detail.resteDu);
    }
    const payment = paymentSchema.safeParse(op.payload);
    if (!payment.success) continue;
    if (op.type === "supplier.payment") add(op.entityId, -payment.data.montant);
    if (op.type === "purchase.payment") {
      const local = payLocalSchema.safeParse(op.local);
      if (local.success) add(local.data.supplierId, -payment.data.montant);
    }
  }
  return delta;
}

const debtorSchema = z.looseObject({ id: z.string(), dette: z.number() });

function withDebt(row: z.infer<typeof debtorSchema>, delta: Map<string, number>) {
  const change = delta.get(row.id);
  return change === undefined || change === 0
    ? row
    : { ...row, dette: Math.max(0, row.dette + change), enAttente: true };
}

function suppliers(path: string, payload: unknown, ops: OutboxOperation[]) {
  const delta = supplierDebts(ops);
  if (delta.size === 0) return payload;
  if (path === "/suppliers") {
    const parsed = listOf(debtorSchema).safeParse(payload);
    if (!parsed.success) return payload;
    return { ...parsed.data, data: parsed.data.data.map((r) => withDebt(r, delta)) };
  }
  if (path === "/suppliers/summary") {
    const parsed = z
      .looseObject({ data: z.looseObject({ totalDette: z.number() }) })
      .safeParse(payload);
    if (!parsed.success) return payload;
    const change = [...delta.values()].reduce((sum, value) => sum + value, 0);
    const totalDette = Math.max(0, parsed.data.data.totalDette + change);
    return { ...parsed.data, data: { ...parsed.data.data, totalDette } };
  }
  const parsed = z.looseObject({ data: debtorSchema }).safeParse(payload);
  if (!parsed.success) return payload;
  return { ...parsed.data, data: withDebt(parsed.data.data, delta) };
}

function stockList(payload: unknown, ops: OutboxOperation[]) {
  const deltas = stockDeltas(ops);
  if (deltas.size === 0) return payload;
  const parsed = listOf(
    z.looseObject({ productId: z.string(), stock: z.number() }),
  ).safeParse(payload);
  if (!parsed.success) return payload;
  return {
    ...parsed.data,
    data: parsed.data.data.map((row) => {
      const delta = deltas.get(row.productId);
      return delta === undefined
        ? row
        : { ...row, stock: Math.round((row.stock + delta) * 1000) / 1000 };
    }),
  };
}

function pendingMovements(ops: OutboxOperation[]) {
  return ops.flatMap((op) => {
    if (op.type !== "stock.exit") return [];
    const parsed = movementLocalSchema.safeParse(op.local);
    return parsed.success ? [{ ...parsed.data.movement, enAttente: true }] : [];
  });
}

function movementsList(payload: unknown, query: URLSearchParams, ops: OutboxOperation[]) {
  const filtered = ["search", "productId", "userId", "from", "to"].some((k) =>
    query.has(k),
  );
  const type = query.get("type");
  if (!firstPage(query) || filtered || (type !== null && type !== "SORTIE"))
    return payload;
  const parsed = listOf(refSchema).safeParse(payload);
  if (!parsed.success) return payload;
  const present = new Set(parsed.data.data.map((row) => row.id));
  const extra = pendingMovements(ops)
    .filter((m) => !present.has(m.id))
    .reverse();
  return { ...parsed.data, data: [...extra, ...parsed.data.data] };
}

/** La réponse de lecture, complétée par les opérations de stock et d'achat en attente. */
export async function withPendingStock(
  path: string,
  query: URLSearchParams,
  payload: unknown,
): Promise<unknown> {
  if (!/^\/(purchases|suppliers|stock)(\/|$)/.test(path)) return payload;
  const ops = await waiting();
  if (ops.length === 0) return payload;
  if (path === "/purchases") return purchasesList(payload, query, ops);
  if (/^\/purchases\/[^/]+$/.test(path)) return purchaseDetail(payload, ops);
  if (/^\/suppliers(\/[^/]+)?$/.test(path)) return suppliers(path, payload, ops);
  if (path === "/stock") return stockList(payload, ops);
  if (path === "/stock/movements") return movementsList(payload, query, ops);
  return payload;
}

/** L'achat ou la sortie créés sur l'appareil, pour ouvrir leur fiche avant tout envoi. */
export async function answerFromPending(
  key: string,
): Promise<{ payload: unknown } | null> {
  try {
    const path = key.split("?")[0] ?? "";
    const match = /^(\/purchases|\/stock\/movements)\/([^/]+)$/.exec(path);
    if (match === null) return null;
    const ops = await waiting();
    const rows: { id?: unknown }[] =
      match[1] === "/purchases" ? created(ops) : pendingMovements(ops);
    const found = rows.find((row) => row.id === match[2]);
    return found === undefined ? null : { payload: { success: true, data: found } };
  } catch {
    return null;
  }
}
