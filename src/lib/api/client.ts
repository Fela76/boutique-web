import * as z from "zod";
import { answerFromCopies } from "@/lib/offline/directories";
import { answerFromPendingCatalog } from "@/lib/offline/pending-catalog";
import { withPending } from "@/lib/offline/pending-overlay";
import { answerFromPendingExpenses } from "@/lib/offline/pending-expenses";
import { answerFromPending } from "@/lib/offline/pending-stock";
import { keepRead, readKey, recallRead } from "@/lib/offline/read-cache";
import { ApiError } from "./errors";
import { announceFreshRead } from "./fresh-reads";
import { serverOrCopy } from "./slow-network";

/**
 * Client HTTP unique du navigateur (règle SmartSMS : aucun `fetch` dispersé
 * dans les composants). Il appelle le proxy `/api/…`, lit l'enveloppe
 * `{ success, data, meta }` et valide `data` avec un schéma zod : une dérive
 * du contrat se voit comme une erreur, pas comme un écran faux.
 */
const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({
    statusCode: z.number(),
    message: z.union([z.string(), z.array(z.string())]),
    code: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});

const pageMetaSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
});

export type PageMeta = z.infer<typeof pageMetaSchema>;
export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

type Query = Record<string, string | number | boolean | undefined>;
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  return `/api${path}${search === "" ? "" : `?${search}`}`;
}

/** Une lecture passe par la copie de l'appareil quand le serveur est injoignable. */
interface Options {
  /**
   * Abandonne l'appel au bout de ce délai, comme une coupure (`NETWORK`). Seulement pour une
   * écriture qui peut être rejouée sans doublon : le serveur l'a peut-être déjà reçue.
   */
  timeoutMs?: number;
}

async function send(
  method: Method,
  path: string,
  body?: unknown,
  query?: Query,
  options?: Options,
) {
  const key = method === "GET" ? readKey(buildUrl(path, query)) : null;
  if (key === null) return request(method, path, body, query, options);
  let copyShown = false;
  const answer = await serverOrCopy(
    async () => {
      const payload = await request(method, path, body, query);
      // Réseau lent : la copie est déjà à l'écran. Si la vraie réponse diffère, l'écran relit.
      void keepRead(key, payload).then((changed) => {
        if (changed && copyShown) announceFreshRead();
      });
      return { payload };
    },
    async () => {
      const copy =
        (await answerFromPending(key)) ??
        (await answerFromPendingCatalog(key)) ??
        (await answerFromPendingExpenses(key)) ??
        (await recallRead(key)) ??
        (await answerFromCopies(key));
      copyShown = copy !== null;
      return copy;
    },
  );
  return withPending(key, answer.payload);
}

/** En-tête qui dit au serveur : « c'est mon second essai », une session encore refusée est morte. */
export const SESSION_RETRY_HEADER = "x-session-retry";
const SESSION_RETRY_DELAY_MS = 700;

async function request(
  method: Method,
  path: string,
  body?: unknown,
  query?: Query,
  options?: Options,
) {
  // Un fichier part en multipart : le navigateur pose lui-même l'en-tête et sa « boundary ».
  const isForm = body instanceof FormData;
  const send = (retry: boolean): Promise<Response> =>
    fetch(buildUrl(path, query), {
      method,
      headers: {
        ...(body === undefined || isForm ? {} : { "Content-Type": "application/json" }),
        ...(retry ? { [SESSION_RETRY_HEADER]: "1" } : {}),
      },
      ...(body === undefined ? {} : { body: isForm ? body : JSON.stringify(body) }),
      credentials: "same-origin",
      ...(options?.timeoutMs === undefined
        ? {}
        : { signal: AbortSignal.timeout(options.timeoutMs) }),
    });
  let response: Response;
  try {
    response = await send(false);
    if (response.status === 401) {
      // Plusieurs requêtes en même temps peuvent renouveler la session en parallèle : l'une
      // gagne, les autres reçoivent un 401 alors que les nouveaux cookies viennent d'arriver.
      // On réessaie donc une fois, un instant plus tard, avant de parler de session morte.
      await new Promise((resolve) => setTimeout(resolve, SESSION_RETRY_DELAY_MS));
      response = await send(true);
    }
  } catch {
    throw new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." });
  }
  if (response.status === 204) {
    return null;
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorEnvelopeSchema.safeParse(payload);
    throw parsed.success
      ? new ApiError({
          status: response.status,
          message: parsed.data.error.message,
          code: parsed.data.error.code,
          details: parsed.data.error.details,
        })
      : new ApiError({ status: response.status, message: "Erreur inattendue." });
  }
  return payload;
}

function parseData<T>(payload: unknown, schema: z.ZodType<T>): T {
  return z.object({ success: z.literal(true), data: schema }).parse(payload).data;
}

export const api = {
  /** Lit une adresse seulement pour la garder sur l'appareil ; un échec est sans conséquence. */
  async prefetch(path: string, query?: Query): Promise<unknown> {
    const key = readKey(buildUrl(path, query));
    if (key === null) return null;
    try {
      const payload = await request("GET", path, undefined, query);
      await keepRead(key, payload);
      return payload;
    } catch {
      // Réseau coupé ou accès refusé : la copie précédente reste.
      return null;
    }
  },
  async get<T>(path: string, schema: z.ZodType<T>, query?: Query): Promise<T> {
    return parseData(await send("GET", path, undefined, query), schema);
  },
  async post<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: Options,
  ): Promise<T> {
    return parseData(await send("POST", path, body, undefined, options), schema);
  },
  /** Envoie un fichier (`multipart/form-data`) : import de produits. */
  async postForm<T>(
    path: string,
    form: FormData,
    schema: z.ZodType<T>,
    query?: Query,
  ): Promise<T> {
    return parseData(await send("POST", path, form, query), schema);
  },
  /** Remplace une ressource ou une liste entière (ex. les conditionnements d'un produit). */
  async put<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: Options,
  ): Promise<T> {
    return parseData(await send("PUT", path, body, undefined, options), schema);
  },
  async patch<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: Options,
  ): Promise<T> {
    return parseData(await send("PATCH", path, body, undefined, options), schema);
  },
  /** Supprime une ressource ; la route répond 204 sans corps. */
  async delete(path: string): Promise<void> {
    await send("DELETE", path);
  },
  /** Pour une route qui répond 204 sans corps. */
  async postNoContent(path: string, body?: unknown): Promise<void> {
    await send("POST", path, body);
  },
  /** Une page brute du serveur, sans copie ni secours : sert à recopier un annuaire entier. */
  raw(path: string, query: Query): Promise<unknown> {
    return request("GET", path, undefined, query);
  },
  /** Liste paginée : les éléments dans `data`, la pagination dans `meta`. */
  async getPage<T>(
    path: string,
    itemSchema: z.ZodType<T>,
    query?: Query,
  ): Promise<Page<T>> {
    const payload = await send("GET", path, undefined, query);
    const parsed = z
      .object({
        success: z.literal(true),
        data: z.array(itemSchema),
        meta: pageMetaSchema,
      })
      .parse(payload);
    return { items: parsed.data, meta: parsed.meta };
  },
};
