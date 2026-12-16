import * as z from "zod";
import { getDb } from "./db";

/**
 * Sans réseau, répondre à une lecture que l'appareil n'a jamais faite telle quelle : une recherche
 * de client, la fiche d'un fournisseur jamais ouverte… Les clients et les fournisseurs sont copiés
 * en entier (« annuaire ») ; les autres fiches sont retrouvées dans les listes déjà gardées.
 */
export const DIRECTORIES = ["/customers", "/suppliers"] as const;
type DirectoryPath = (typeof DIRECTORIES)[number];

const directoryKey = (path: DirectoryPath): string => `annuaire:${path}`;

const personSchema = z.looseObject({
  id: z.string(),
  nom: z.string(),
  telephone: z.string().nullable(),
  quartier: z.string().nullable(),
  actif: z.boolean(),
  dette: z.number(),
});
type Person = z.infer<typeof personSchema>;

const pageSchema = z.object({
  data: z.array(personSchema),
  meta: z.object({ totalPages: z.number() }),
});
const rowsSchema = z.object({ data: z.array(z.looseObject({ id: z.string() })) });

const PAGE_SIZE = 100;
const MAX_PAGES = 30;

/**
 * Copie tout l'annuaire, actifs et désactivés. `read` lit une page sur le serveur. Un échec en
 * cours de route laisse la copie précédente en place.
 */
export async function copyDirectory(
  path: DirectoryPath,
  read: (query: Record<string, string | number | boolean>) => Promise<unknown>,
): Promise<void> {
  const rows: Person[] = [];
  for (const actif of [true, false]) {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const result = pageSchema.parse(await read({ actif, page, limit: PAGE_SIZE }));
      rows.push(...result.data);
      if (page >= result.meta.totalPages) break;
    }
  }
  await getDb().reads.put({
    key: directoryKey(path),
    payload: rows,
    savedAt: Date.now(),
  });
}

async function directory(path: DirectoryPath): Promise<Person[] | null> {
  const entry = await getDb().reads.get(directoryKey(path));
  const parsed = z.array(personSchema).safeParse(entry?.payload);
  return parsed.success ? parsed.data : null;
}

/** « Mamadou Bâ » se trouve en tapant « mamadou ba ». */
const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const digits = (text: string): string => text.replace(/\D/g, "");

function matches(person: Person, search: string): boolean {
  const text = plain(search);
  if (plain(person.nom).includes(text) || plain(person.quartier ?? "").includes(text))
    return true;
  const number = digits(search);
  return number !== "" && digits(person.telephone ?? "").includes(number);
}

function listFrom(rows: Person[], query: URLSearchParams) {
  const search = query.get("search")?.trim() ?? "";
  const actif = query.get("actif");
  const kept = rows.filter(
    (row) =>
      (actif === null || String(row.actif) === actif) &&
      (query.get("avecDette") !== "true" || row.dette > 0) &&
      (search === "" || matches(row, search)),
  );
  const direction = query.get("sortOrder") === "asc" ? 1 : -1;
  kept.sort((a, b) =>
    query.get("sortBy") === "dette"
      ? direction * (a.dette - b.dette) || a.nom.localeCompare(b.nom, "fr")
      : direction * a.nom.localeCompare(b.nom, "fr"),
  );
  const page = Number(query.get("page") ?? 1);
  const limit = Number(query.get("limit") ?? 20);
  return {
    success: true,
    data: kept.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: kept.length, totalPages: Math.ceil(kept.length / limit) },
  };
}

/** Une ligne portant cet identifiant, dans n'importe quelle liste gardée de cette adresse. */
async function rowFromLists(path: string, id: string): Promise<unknown> {
  const entries = await getDb().reads.where("key").startsWith(`${path}?`).toArray();
  for (const entry of entries.sort((a, b) => b.savedAt - a.savedAt)) {
    const parsed = rowsSchema.safeParse(entry.payload);
    const row = parsed.success ? parsed.data.data.find((r) => r.id === id) : undefined;
    if (row !== undefined) return { success: true, data: row };
  }
  return null;
}

const withSupplier = z.looseObject({
  fournisseur: z.looseObject({ id: z.string().nullable() }),
});

async function purchasesOf(supplierId: string, query: URLSearchParams) {
  const entries = await getDb().reads.where("key").startsWith("/purchases?").toArray();
  const found = new Map<string, unknown>();
  for (const entry of entries) {
    const parsed = rowsSchema.safeParse(entry.payload);
    for (const row of parsed.success ? parsed.data.data : []) {
      const supplier = withSupplier.safeParse(row);
      if (supplier.success && supplier.data.fournisseur.id === supplierId)
        found.set(row.id, row);
    }
  }
  const limit = Number(query.get("limit") ?? 20);
  return {
    success: true,
    data: [...found.values()].slice(0, limit),
    meta: { page: 1, limit, total: found.size, totalPages: 1 },
  };
}

async function detailOf(path: string): Promise<unknown> {
  const match = /^(\/customers|\/suppliers|\/expenses|\/stock\/movements)\/([^/]+)$/.exec(
    path,
  );
  const base = match?.[1];
  const id = match?.[2];
  if (base === undefined || id === undefined || id === "summary") return null;
  if (base !== "/customers" && base !== "/suppliers") return rowFromLists(base, id);
  const row = (await directory(base))?.find((person) => person.id === id);
  if (row === undefined) return null;
  return {
    success: true,
    data: base === "/customers" ? { ...row, ventesRecentes: [], paiements: [] } : row,
  };
}

/** La réponse reconstruite pour cette clé de lecture, ou `null` si l'appareil n'a pas de quoi. */
export async function answerFromCopies(
  key: string,
): Promise<{ payload: unknown } | null> {
  try {
    const [path = "", search = ""] = key.split("?");
    const query = new URLSearchParams(search);
    let payload: unknown = null;
    const base = DIRECTORIES.find((candidate) => candidate === path);
    const supplierId = query.get("supplierId");
    if (base !== undefined) {
      const rows = await directory(base);
      if (rows !== null) payload = listFrom(rows, query);
    } else if (path === "/purchases" && supplierId !== null && !query.has("search")) {
      payload = await purchasesOf(supplierId, query);
    } else {
      payload = await detailOf(path);
    }
    return payload === null ? null : { payload };
  } catch {
    return null;
  }
}
