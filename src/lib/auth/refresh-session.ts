import { backendPath, backendUrl } from "@/lib/api/backend";
import { authTokensSchema, type AuthTokens } from "./session-user";

export type RefreshResult =
  | { status: "ok"; tokens: AuthTokens }
  /** Jeton expiré, révoqué ou déjà consommé : la session est morte. */
  | { status: "refused" }
  /** API injoignable : la session est peut-être encore valide. */
  | { status: "unavailable" };

/**
 * Renouvellement partagé (repris de SmartSMS) : l'API fait tourner le jeton
 * et révoque la session si un jeton déjà consommé revient. Plusieurs appels
 * simultanés avec le même jeton doivent donc partager UN seul renouvellement.
 * Le résultat reste en mémoire quelques secondes pour les retardataires.
 *
 * Mémoire par processus : à revoir si le web tourne en plusieurs instances.
 */
const MEMORY_MS = 10_000;
const inFlight = new Map<string, Promise<RefreshResult>>();

type Fetcher = typeof fetch;

async function callBackend(
  refreshToken: string,
  fetcher: Fetcher,
): Promise<RefreshResult> {
  let response: Response;
  try {
    response = await fetcher(`${backendUrl()}${backendPath("auth/refresh")}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
  } catch {
    return { status: "unavailable" };
  }
  if (response.status >= 500) {
    return { status: "unavailable" };
  }
  if (!response.ok) {
    return { status: "refused" };
  }
  const parsed = authTokensSchema.safeParse(await response.json());
  return parsed.success
    ? { status: "ok", tokens: parsed.data.data }
    : { status: "refused" };
}

export function refreshSession(
  refreshToken: string,
  fetcher: Fetcher = fetch,
): Promise<RefreshResult> {
  const existing = inFlight.get(refreshToken);
  if (existing !== undefined) {
    return existing;
  }
  const pending = callBackend(refreshToken, fetcher);
  inFlight.set(refreshToken, pending);
  void pending.finally(() => {
    setTimeout(() => inFlight.delete(refreshToken), MEMORY_MS).unref?.();
  });
  return pending;
}

/** Pour les tests uniquement. */
export function resetRefreshMemory(): void {
  inFlight.clear();
}
