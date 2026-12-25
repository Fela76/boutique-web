import { NextResponse, type NextRequest } from "next/server";
import { backendPath, backendUnreachable, backendUrl } from "@/lib/api/backend";
import { refreshSession, type RefreshResult } from "@/lib/auth/refresh-session";
import {
  clearSessionCookies,
  readAccessToken,
  readRefreshToken,
  setSessionCookies,
} from "@/lib/auth/session";

/**
 * Proxy BFF (repris de SmartSMS, ADR-0001) : le navigateur appelle `/api/…`,
 * ce handler relaie vers l'API NestJS en ajoutant `Authorization` à partir du
 * cookie `httpOnly`. Sur un 401, il renouvelle la session une fois et rejoue
 * l'appel ; le navigateur ne voit un 401 que si la session est morte.
 */

/** Routes servies par leur propre handler, qui range les jetons en cookie. */
const BLOCKED = new Set([
  "auth/login",
  "auth/refresh",
  "auth/change-password",
  "auth/attach-device",
]);

/** En-têtes propres à la connexion, à ne pas relayer. */
const DROPPED_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "cookie",
  "authorization",
  "x-session-retry",
]);

async function callBackend(
  request: NextRequest,
  target: string,
  body: ArrayBuffer | undefined,
  token: string | undefined,
): Promise<Response | null> {
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!DROPPED_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  if (token !== undefined) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  try {
    return await fetch(target, {
      method: request.method,
      headers,
      ...(body !== undefined ? { body } : {}),
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

async function toBrowser(response: Response): Promise<NextResponse> {
  if (response.status === 204) {
    return new NextResponse(null, { status: 204 });
  }
  const type = response.headers.get("Content-Type") ?? "application/json";
  const headers: Record<string, string> = { "Content-Type": type };
  // Une photo de produit porte une adresse versionnée : le navigateur la garde longtemps.
  const cache = response.headers.get("Cache-Control");
  if (response.ok && type.startsWith("image/") && cache !== null) {
    headers["Cache-Control"] = cache;
  }
  return new NextResponse(await response.arrayBuffer(), {
    status: response.status,
    headers,
  });
}

async function relay(
  request: NextRequest,
  context: { params: Promise<{ chemin: string[] }> },
): Promise<Response> {
  const { chemin } = await context.params;
  const relative = chemin.join("/");
  if (BLOCKED.has(relative)) {
    return NextResponse.json({ success: false }, { status: 404 });
  }

  const target = `${backendUrl()}${backendPath(relative)}${request.nextUrl.search}`;
  const body =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  let response = await callBackend(request, target, body, await readAccessToken());
  if (response === null) return backendUnreachable(request.nextUrl.pathname);

  const refreshToken = await readRefreshToken();
  let renewed: Extract<RefreshResult, { status: "ok" }> | null = null;
  if (response.status === 401 && refreshToken !== undefined) {
    const refresh = await refreshSession(refreshToken);
    if (refresh.status === "unavailable") {
      return backendUnreachable(request.nextUrl.pathname);
    }
    if (refresh.status === "ok") {
      renewed = refresh;
      response = await callBackend(request, target, body, refresh.tokens.accessToken);
      if (response === null) return backendUnreachable(request.nextUrl.pathname);
    }
  }

  const forwarded = await toBrowser(response);
  if (response.status === 401) {
    // Premier 401 : peut-être le perdant d'un renouvellement en parallèle, dont le gagnant
    // vient de poser de nouveaux cookies ; les effacer ici les détruirait. Le navigateur
    // réessaie une fois (en-tête « second essai ») : si c'est encore refusé, la session est morte.
    if (request.headers.get("x-session-retry") === "1") clearSessionCookies(forwarded);
  } else if (renewed !== null) {
    setSessionCookies(forwarded, renewed.tokens);
  }
  return forwarded;
}

export const GET = relay;
export const POST = relay;
export const PATCH = relay;
export const PUT = relay;
export const DELETE = relay;
