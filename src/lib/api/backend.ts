import { NextResponse } from "next/server";

/**
 * Côté serveur uniquement (Route Handlers). `BACKEND_URL` n'a pas de préfixe
 * NEXT_PUBLIC_ : elle n'entre jamais dans le bundle du navigateur.
 */
export function backendUrl(): string {
  const url = process.env.BACKEND_URL;
  if (url === undefined || url === "") {
    throw new Error("BACKEND_URL n'est pas définie (voir .env.example).");
  }
  return url.replace(/\/$/, "");
}

/** `health` est hors versionnage ; tout le reste est sous `/api/v1`. */
export function backendPath(relative: string): string {
  const clean = relative.replace(/^\/+/, "");
  return clean === "health" ? "/api/health" : `/api/v1/${clean}`;
}

export function backendUnreachable(path: string): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        statusCode: 503,
        code: "BACKEND_UNREACHABLE",
        message: "Le serveur ne répond pas. Réessayez dans un instant.",
        error: "ServiceUnavailable",
        path,
        timestamp: new Date().toISOString(),
      },
    },
    { status: 503 },
  );
}
