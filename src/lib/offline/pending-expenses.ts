import * as z from "zod";
import { getDb, type OutboxOperation } from "./db";

/**
 * Dépenses saisies, modifiées ou annulées sans Internet, ajoutées aux réponses de lecture tant
 * qu'elles ne sont pas parties : la liste, la fiche et les totaux disent la même chose.
 */
const fieldsSchema = z.object({
  categoryId: z.string().optional(),
  montant: z.number().optional(),
  moyen: z.string().optional(),
  date: z.string().optional(),
  description: z.string().nullish(),
});
const createSchema = fieldsSchema.required({
  categoryId: true,
  montant: true,
  moyen: true,
  date: true,
});
const rowSchema = z.looseObject({
  id: z.string(),
  categoryId: z.string(),
  categorie: z.string(),
  montant: z.number(),
  date: z.string(),
  annulation: z.unknown(),
});
type Row = z.infer<typeof rowSchema>;
const beforeSchema = z.object({ avant: rowSchema });
const reasonSchema = z.object({ motif: z.string() });

function waiting(): Promise<OutboxOperation[]> {
  return getDb()
    .outbox.where("status")
    .anyOf("pending", "sending", "error")
    .sortBy("seq");
}

async function categoryName(id: string): Promise<string> {
  const entry = await getDb().reads.get("/expense-categories?");
  const parsed = z
    .object({ data: z.array(z.object({ id: z.string(), nom: z.string() })) })
    .safeParse(entry?.payload);
  const found = parsed.success ? parsed.data.data.find((c) => c.id === id) : undefined;
  return found?.nom ?? "—";
}

/** La dépense après une modification ou une annulation en attente. */
async function applied<T extends Row>(row: T, op: OutboxOperation): Promise<T> {
  if (op.entityId !== row.id) return row;
  if (op.type === "expense.cancel") {
    const parsed = reasonSchema.safeParse(op.payload);
    if (!parsed.success) return row;
    const annulation = { le: op.occurredAt, motif: parsed.data.motif, par: "vous" };
    return { ...row, annulation, enAttente: true };
  }
  if (op.type !== "expense.update") return row;
  const parsed = fieldsSchema.safeParse(op.payload);
  if (!parsed.success) return row;
  const changes = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  );
  const category = parsed.data.categoryId;
  return {
    ...row,
    ...changes,
    ...(category === undefined ? {} : { categorie: await categoryName(category) }),
    enAttente: true,
  };
}

async function withChanges<T extends Row>(row: T, ops: OutboxOperation[]): Promise<T> {
  let current = row;
  for (const op of ops) current = await applied(current, op);
  return current;
}

async function created(ops: OutboxOperation[]) {
  const found = [];
  for (const op of ops) {
    if (op.type !== "expense.create") continue;
    const parsed = createSchema.safeParse(op.payload);
    if (!parsed.success) continue;
    const e = parsed.data;
    const row = {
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
    };
    found.push(await withChanges(row, ops));
  }
  return found;
}

function inPeriod(row: Row, query: URLSearchParams): boolean {
  const from = query.get("from");
  const to = query.get("to");
  const category = query.get("categoryId");
  if ((from !== null && row.date < from) || (to !== null && row.date > to)) return false;
  return category === null || row.categoryId === category;
}

function listed(row: Row, query: URLSearchParams): boolean {
  if (query.has("search") || !inPeriod(row, query)) return false;
  const statut = query.get("statut");
  if (statut === null) return true;
  return (statut === "ANNULEE") === (row.annulation !== null);
}

async function list(payload: unknown, query: URLSearchParams, ops: OutboxOperation[]) {
  const parsed = z.looseObject({ data: z.array(rowSchema) }).safeParse(payload);
  if (!parsed.success) return payload;
  const rows = await Promise.all(parsed.data.data.map((row) => withChanges(row, ops)));
  if (Number(query.get("page") ?? 1) !== 1) return { ...parsed.data, data: rows };
  const present = new Set(rows.map((row) => row.id));
  const extra = (await created(ops)).filter(
    (e) => !present.has(e.id) && listed(e, query),
  );
  return { ...parsed.data, data: [...extra, ...rows] };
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
type Summary = z.infer<typeof summarySchema>["data"];

/** Ajoute (`sign` 1) ou retire (-1) une dépense des totaux, si elle compte pour ces filtres. */
function count(summary: Summary, row: Row, sign: 1 | -1, query: URLSearchParams): void {
  if (row.annulation !== null || query.has("search") || !inPeriod(row, query)) return;
  summary.total += sign * row.montant;
  summary.nombre += sign;
  const line = summary.parCategorie.find((c) => c.categoryId === row.categoryId);
  if (line !== undefined) {
    line.total += sign * row.montant;
    line.nombre += sign;
  } else if (sign === 1) {
    summary.parCategorie.push({
      categoryId: row.categoryId,
      categorie: row.categorie,
      total: row.montant,
      nombre: 1,
    });
  }
}

/** Les dépenses du serveur touchées ici, telles qu'il les connaît : une entrée par dépense. */
function originals(ops: OutboxOperation[]): Map<string, Row> {
  const found = new Map<string, Row>();
  const local = new Set(
    ops.filter((op) => op.type === "expense.create").map((op) => op.entityId),
  );
  for (const op of ops) {
    if (op.type !== "expense.update" && op.type !== "expense.cancel") continue;
    if (local.has(op.entityId) || found.has(op.entityId)) continue;
    const parsed = beforeSchema.safeParse(op.local);
    if (parsed.success) found.set(op.entityId, parsed.data.avant);
  }
  return found;
}

async function summary(payload: unknown, query: URLSearchParams, ops: OutboxOperation[]) {
  const parsed = summarySchema.safeParse(payload);
  if (!parsed.success) return payload;
  const result = structuredClone(parsed.data);
  for (const before of originals(ops).values()) {
    count(result.data, before, -1, query);
    count(result.data, await withChanges(before, ops), 1, query);
  }
  for (const row of await created(ops)) count(result.data, row, 1, query);
  result.data.parCategorie = result.data.parCategorie.filter((c) => c.nombre > 0);
  return result;
}

/** La réponse de lecture des dépenses, avec ce qui attend d'être envoyé. */
export async function withPendingExpenses(
  path: string,
  query: URLSearchParams,
  payload: unknown,
): Promise<unknown> {
  if (!/^\/expenses(\/|$)/.test(path)) return payload;
  const ops = await waiting();
  if (ops.length === 0) return payload;
  if (path === "/expenses") return list(payload, query, ops);
  if (path === "/expenses/summary") return summary(payload, query, ops);
  const parsed = z.looseObject({ data: rowSchema }).safeParse(payload);
  if (!parsed.success) return payload;
  return { ...parsed.data, data: await withChanges(parsed.data.data, ops) };
}

/** La fiche d'une dépense que seul cet appareil connaît. */
export async function answerFromPendingExpenses(
  key: string,
): Promise<{ payload: unknown } | null> {
  try {
    const id = /^\/expenses\/([^/?]+)$/.exec(key.split("?")[0] ?? "")?.[1];
    if (id === undefined || id === "summary") return null;
    const found = (await created(await waiting())).find((row) => row.id === id);
    return found === undefined ? null : { payload: { success: true, data: found } };
  } catch {
    return null;
  }
}
