import * as z from "zod";
import { getDb, type OutboxOperation } from "./db";
import type { Operation } from "./send-or-queue";

/**
 * L'inventaire sans Internet. Une session commencée sans réseau est un brouillon gardé sur
 * l'appareil ; elle part en entier à sa validation (`inventory.record`). Une session déjà connue
 * du serveur continue par petites opérations (compter, retirer, valider, abandonner), ajoutées
 * aux réponses de lecture tant qu'elles ne sont pas parties.
 */
const DRAFT_KEY = "inventaire.brouillon";

const lineSchema = z.looseObject({
  productId: z.string(),
  nom: z.string(),
  imageUrl: z.string().nullable(),
  categorie: z.object({ id: z.string(), nom: z.string() }).nullable(),
  unite: z.string(),
  decimale: z.boolean(),
  quantiteTheorique: z.number(),
  quantiteComptee: z.number(),
  ecart: z.number(),
  valeurEcart: z.number(),
});
export type LocalInventoryLine = z.infer<typeof lineSchema>;

const draftSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  lignes: z.array(lineSchema.extend({ compteLe: z.string() })),
});
type Draft = z.infer<typeof draftSchema>;

type Status = "EN_COURS" | "VALIDE" | "ABANDONNE";

export interface LocalInventoryDetail {
  id: string;
  numero: string;
  statut: Status;
  note: string | null;
  creePar: string;
  validePar: string | null;
  produits: number;
  ecarts: number | null;
  valeurEcart: number | null;
  createdAt: string;
  valideLe: string | null;
  lignes: LocalInventoryLine[];
  nbEcarts: number;
  totalEcart: number;
  enAttente?: boolean;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

function totals(lignes: LocalInventoryLine[]) {
  return {
    produits: lignes.length,
    nbEcarts: lignes.filter((line) => line.ecart !== 0).length,
    totalEcart: lignes.reduce((sum, line) => sum + line.valeurEcart, 0),
  };
}

function detailOf(
  id: string,
  createdAt: string,
  lignes: LocalInventoryLine[],
  valideLe: string | null,
): LocalInventoryDetail {
  const sums = totals(lignes);
  return {
    id,
    // Pas encore de numéro : c'est le serveur qui le donne.
    numero: "",
    statut: valideLe === null ? "EN_COURS" : "VALIDE",
    note: null,
    creePar: "",
    validePar: null,
    ecarts: valideLe === null ? null : sums.nbEcarts,
    valeurEcart: valideLe === null ? null : sums.totalEcart,
    createdAt,
    valideLe,
    lignes,
    ...sums,
    enAttente: true,
  };
}

/** Un produit compté, tel que l'appareil le connaît : stock attendu et écart. */
export async function localLine(
  productId: string,
  quantiteComptee: number,
): Promise<LocalInventoryLine> {
  const db = getDb();
  const [product, stock] = await Promise.all([
    db.products.get(productId),
    db.stock.get(productId),
  ]);
  const [unit, category] = await Promise.all([
    product === undefined ? undefined : db.units.get(product.unitId),
    product?.categoryId == null ? undefined : db.categories.get(product.categoryId),
  ]);
  const quantiteTheorique = stock?.quantite ?? 0;
  const ecart = round3(quantiteComptee - quantiteTheorique);
  return {
    productId,
    nom: product?.nom ?? "",
    imageUrl: product?.imageUrl ?? null,
    categorie: category === undefined ? null : { id: category.id, nom: category.nom },
    unite: unit?.nom ?? "",
    decimale: unit?.decimale ?? false,
    quantiteTheorique,
    quantiteComptee,
    ecart,
    valeurEcart: Math.round(ecart * (product?.coutRevient ?? product?.prixAchat ?? 0)),
  };
}

async function readDraft(): Promise<Draft | null> {
  try {
    const raw = (await getDb().meta.get(DRAFT_KEY))?.value;
    if (raw === undefined) return null;
    const parsed = draftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    // Pas de stockage sur cet appareil : pas de brouillon.
    return null;
  }
}

const writeDraft = (draft: Draft) =>
  getDb().meta.put({ key: DRAFT_KEY, value: JSON.stringify(draft) });

const draftDetail = (draft: Draft): LocalInventoryDetail =>
  detailOf(draft.id, draft.createdAt, draft.lignes, null);

/** La session commencée sur cet appareil et pas encore validée, s'il y en a une. */
export async function openDraft(): Promise<LocalInventoryDetail | null> {
  const draft = await readDraft();
  return draft === null ? null : draftDetail(draft);
}

export async function startDraft(): Promise<LocalInventoryDetail> {
  const draft = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lignes: [],
  };
  await writeDraft(draft);
  return draftDetail(draft);
}

export async function isDraft(id: string): Promise<boolean> {
  return (await readDraft())?.id === id;
}

export async function setDraftCount(
  productId: string,
  quantiteComptee: number,
): Promise<LocalInventoryLine> {
  const draft = await readDraft();
  const line = await localLine(productId, quantiteComptee);
  if (draft === null) return line;
  const counted = { ...line, compteLe: new Date().toISOString() };
  const known = draft.lignes.some((l) => l.productId === productId);
  const lignes = known
    ? draft.lignes.map((l) => (l.productId === productId ? counted : l))
    : [...draft.lignes, counted];
  await writeDraft({ ...draft, lignes });
  return line;
}

export async function removeDraftCount(productId: string): Promise<void> {
  const draft = await readDraft();
  if (draft === null) return;
  await writeDraft({
    ...draft,
    lignes: draft.lignes.filter((l) => l.productId !== productId),
  });
}

export async function clearDraft(): Promise<void> {
  await getDb().meta.delete(DRAFT_KEY);
}

/** Ce que la validation changera au stock de l'appareil. */
export function stockChanges(
  lignes: readonly { productId: string; ecart: number }[],
): { productId: string; quantite: number }[] {
  return lignes
    .filter((line) => line.ecart !== 0)
    .map((line) => ({ productId: line.productId, quantite: line.ecart }));
}

/** La validation du brouillon : la session entière, avec l'heure de chaque comptage. */
export async function draftValidation(): Promise<{
  operation: Operation;
  detail: LocalInventoryDetail;
} | null> {
  const draft = await readDraft();
  if (draft === null) return null;
  const detail = detailOf(
    draft.id,
    draft.createdAt,
    draft.lignes,
    new Date().toISOString(),
  );
  return {
    detail,
    operation: {
      type: "inventory.record",
      entityId: draft.id,
      payload: {
        lignes: draft.lignes.map(({ productId, quantiteComptee, compteLe }) => ({
          productId,
          quantiteComptee,
          compteLe,
        })),
      },
      local: { stock: stockChanges(draft.lignes), detail },
    },
  };
}

function waiting(): Promise<OutboxOperation[]> {
  return getDb()
    .outbox.where("status")
    .anyOf("pending", "sending", "error")
    .sortBy("seq");
}

const recordedSchema = z.object({
  detail: z.looseObject({ id: z.string(), lignes: z.array(lineSchema) }),
});

function recorded(ops: OutboxOperation[]): LocalInventoryDetail[] {
  return ops.flatMap((op) => {
    if (op.type !== "inventory.record") return [];
    const parsed = recordedSchema.safeParse(op.local);
    return parsed.success
      ? [detailOf(op.entityId, op.occurredAt, parsed.data.detail.lignes, op.occurredAt)]
      : [];
  });
}

/** Une session que seul cet appareil connaît : brouillon, ou validée et pas encore envoyée. */
export async function localInventory(id: string): Promise<LocalInventoryDetail | null> {
  const draft = await readDraft();
  if (draft?.id === id) return draftDetail(draft);
  try {
    return recorded(await waiting()).find((detail) => detail.id === id) ?? null;
  } catch {
    return null;
  }
}

const serverDetailSchema = z.looseObject({
  id: z.string(),
  statut: z.string(),
  lignes: z.array(
    z.looseObject({ productId: z.string(), ecart: z.number(), valeurEcart: z.number() }),
  ),
});
type ServerDetail = z.infer<typeof serverDetailSchema>;

const countedSchema = z.object({ line: lineSchema });
const uncountSchema = z.object({ productId: z.string() });

function withLines(detail: ServerDetail, lignes: ServerDetail["lignes"]): ServerDetail {
  return {
    ...detail,
    lignes,
    produits: lignes.length,
    nbEcarts: lignes.filter((line) => line.ecart !== 0).length,
    totalEcart: lignes.reduce((sum, line) => sum + line.valeurEcart, 0),
    enAttente: true,
  };
}

function applied(detail: ServerDetail, op: OutboxOperation): ServerDetail {
  if (op.entityId !== detail.id) return detail;
  switch (op.type) {
    case "inventory.count": {
      const parsed = countedSchema.safeParse(op.local);
      if (!parsed.success) return detail;
      const { line } = parsed.data;
      const known = detail.lignes.some((l) => l.productId === line.productId);
      return withLines(
        detail,
        known
          ? detail.lignes.map((l) =>
              l.productId === line.productId ? { ...l, ...line } : l,
            )
          : [...detail.lignes, line],
      );
    }
    case "inventory.uncount": {
      const parsed = uncountSchema.safeParse(op.payload);
      if (!parsed.success) return detail;
      return withLines(
        detail,
        detail.lignes.filter((l) => l.productId !== parsed.data.productId),
      );
    }
    case "inventory.validate":
      return { ...detail, statut: "VALIDE", valideLe: op.occurredAt, enAttente: true };
    case "inventory.abandon":
      return { ...detail, statut: "ABANDONNE", enAttente: true };
    default:
      return detail;
  }
}

const listSchema = z.looseObject({
  data: z.array(z.looseObject({ id: z.string(), statut: z.string() })),
});

async function list(payload: unknown, query: URLSearchParams) {
  const parsed = listSchema.safeParse(payload);
  if (!parsed.success) return payload;
  const ops = await waiting();
  const rows = parsed.data.data.map((row) =>
    ops.reduce((current, op) => {
      if (op.entityId !== current.id) return current;
      if (op.type === "inventory.validate") return { ...current, statut: "VALIDE" };
      if (op.type === "inventory.abandon") return { ...current, statut: "ABANDONNE" };
      return current;
    }, row),
  );
  if (Number(query.get("page") ?? 1) !== 1 || query.has("search"))
    return { ...parsed.data, data: rows };
  const present = new Set(rows.map((row) => row.id));
  const draft = await openDraft();
  const statut = query.get("statut");
  const extra = [...(draft === null ? [] : [draft]), ...recorded(ops).reverse()].filter(
    (row) => !present.has(row.id) && (statut === null || row.statut === statut),
  );
  return { ...parsed.data, data: [...extra, ...rows] };
}

/** La réponse de lecture des inventaires, avec ce qui a été fait sur l'appareil. */
export async function withPendingInventories(
  path: string,
  query: URLSearchParams,
  payload: unknown,
): Promise<unknown> {
  if (path === "/inventories") return list(payload, query);
  if (!/^\/inventories\/[^/]+$/.test(path)) return payload;
  const parsed = z.looseObject({ data: serverDetailSchema }).safeParse(payload);
  if (!parsed.success) return payload;
  const ops = await waiting();
  return { ...parsed.data, data: ops.reduce(applied, parsed.data.data) };
}
