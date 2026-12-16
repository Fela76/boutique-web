import { vi } from "vitest";

export interface Call {
  method: string;
  /** Chemin et paramètres, tels que le navigateur les appelle (`/api/products?page=1`). */
  url: string;
  body: unknown;
}

/** Un envoi de fichier arrive en `FormData` : on le lit champ par champ (`{ fichier: File }`). */
function parseBody(body: BodyInit | null | undefined): unknown {
  if (body === undefined || body === null) return undefined;
  if (body instanceof FormData) return Object.fromEntries(body.entries());
  return JSON.parse(String(body)) as unknown;
}

/**
 * Réponse de `POST /api/sync/push` à une opération unique : appliquée, ou refusée avec `erreur`.
 * `then` est appelé avec l'opération reçue (pour faire évoluer le faux serveur).
 */
export function pushAnswer(
  refusal?: { code: string; erreur: string },
  then?: (operation: unknown) => void,
): (call: Call) => unknown {
  return (call) => {
    const { operations } = call.body as { operations: { opId: string }[] };
    const [operation] = operations;
    then?.(operation);
    return {
      resultats: [
        {
          opId: operation?.opId,
          statut: refusal === undefined ? "APPLIQUEE" : "REJETEE",
          erreur: refusal?.erreur ?? null,
          code: refusal?.code ?? null,
        },
      ],
    };
  };
}

type Handler = ((call: Call) => unknown) | Response | object;

const envelope = (data: unknown, meta: unknown = {}): Response =>
  new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });

/** Réponse d'erreur au format de l'API, avec son code (`BARCODE_ALREADY_USED`…). */
export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): Response {
  return new Response(
    JSON.stringify({
      success: false,
      error: {
        statusCode: status,
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    }),
    { status },
  );
}

/** Réponse paginée : les éléments dans `data`, la pagination dans `meta`. */
export function pageOf(
  items: unknown[],
  meta: { page: number; total: number; limit?: number },
): Response {
  const limit = meta.limit ?? 20;
  return envelope(items, {
    page: meta.page,
    limit,
    total: meta.total,
    totalPages: Math.max(1, Math.ceil(meta.total / limit)),
  });
}

/**
 * Faux serveur pour les tests d'écran. Les clés sont `MÉTHODE /chemin` (sans
 * paramètres) ; la valeur est une réponse déjà prête, ou une fonction qui reçoit
 * l'appel. Un appel sans réponse prévue échoue le test : rien ne part en silence.
 */
export function stubApi(handlers: Record<string, Handler>): { calls: Call[] } {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const call: Call = {
        method,
        url,
        body: parseBody(init?.body),
      };
      calls.push(call);
      const path = url.split("?")[0] ?? url;
      const key = `${method} ${path}`;
      if (!(key in handlers)) {
        return Promise.reject(new Error(`Appel non prévu dans le test : ${key}`));
      }
      const handler = handlers[key];
      const result =
        typeof handler === "function" ? (handler as (c: Call) => unknown)(call) : handler;
      return Promise.resolve(result instanceof Response ? result : envelope(result));
    }),
  );
  return { calls };
}
