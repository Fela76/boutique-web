import * as z from "zod";
import { getDb, type OutboxOperation } from "./db";

/**
 * Mouvements annulés, anomalies traitées et plafond de remise changé sans Internet, appliqués aux
 * réponses de lecture tant que ce n'est pas parti vers le serveur.
 */
function waiting(): Promise<OutboxOperation[]> {
  return getDb()
    .outbox.where("status")
    .anyOf("pending", "sending", "error")
    .sortBy("seq");
}

const rowSchema = z.looseObject({ id: z.string() });
const listSchema = z.looseObject({ data: z.array(rowSchema) });
const oneSchema = z.looseObject({ data: rowSchema });

const idsOf = (ops: OutboxOperation[], type: OutboxOperation["type"]): Set<string> =>
  new Set(ops.filter((op) => op.type === type).map((op) => op.entityId));

function movements(path: string, payload: unknown, ops: OutboxOperation[]): unknown {
  const reversed = idsOf(ops, "stock.reverse");
  if (reversed.size === 0) return payload;
  const mark = (row: z.infer<typeof rowSchema>) =>
    reversed.has(row.id) ? { ...row, annulable: false, enAttente: true } : row;
  if (path === "/stock/movements") {
    const list = listSchema.safeParse(payload);
    return list.success ? { ...list.data, data: list.data.data.map(mark) } : payload;
  }
  const one = oneSchema.safeParse(payload);
  return one.success ? { ...one.data, data: mark(one.data.data) } : payload;
}

function anomalies(
  path: string,
  query: URLSearchParams,
  payload: unknown,
  ops: OutboxOperation[],
): unknown {
  const resolved = idsOf(ops, "anomaly.resolve");
  if (resolved.size === 0) return payload;
  if (path === "/anomalies/summary") {
    const parsed = z
      .looseObject({ data: z.looseObject({ aVerifier: z.number() }) })
      .safeParse(payload);
    if (!parsed.success) return payload;
    const aVerifier = Math.max(0, parsed.data.data.aVerifier - resolved.size);
    return { ...parsed.data, data: { ...parsed.data.data, aVerifier } };
  }
  const parsed = listSchema.safeParse(payload);
  if (!parsed.success || query.get("resolu") === "true") return payload;
  return { ...parsed.data, data: parsed.data.data.filter((r) => !resolved.has(r.id)) };
}

const ceilingSchema = z.object({ plafondRemisePct: z.number() });

function boutique(payload: unknown, ops: OutboxOperation[]): unknown {
  const last = ops.filter((op) => op.type === "boutique.update").at(-1);
  const change = ceilingSchema.safeParse(last?.payload);
  const parsed = z.looseObject({ data: z.looseObject({}) }).safeParse(payload);
  if (!change.success || !parsed.success) return payload;
  return { ...parsed.data, data: { ...parsed.data.data, ...change.data } };
}

/** La réponse de lecture, avec les gestes d'administration en attente. */
export async function withPendingAdmin(
  path: string,
  query: URLSearchParams,
  payload: unknown,
): Promise<unknown> {
  const isMovement = /^\/stock\/movements(\/[^/]+)?$/.test(path);
  const isAnomalies = path === "/anomalies" || path === "/anomalies/summary";
  if (!isMovement && !isAnomalies && path !== "/boutique") return payload;
  const ops = await waiting();
  if (ops.length === 0) return payload;
  if (isMovement) return movements(path, payload, ops);
  if (isAnomalies) return anomalies(path, query, payload, ops);
  return boutique(payload, ops);
}
