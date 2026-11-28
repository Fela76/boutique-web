import { NextResponse } from "next/server";
import { backendPath, backendUrl } from "@/lib/api/backend";
import { clearSessionCookies, readAccessToken } from "@/lib/auth/session";

/** Déconnexion : révoque la session côté API, puis efface les cookies. */
export async function POST(): Promise<Response> {
  const token = await readAccessToken();
  if (token !== undefined) {
    // Même si l'API ne répond pas, on efface les cookies : l'utilisateur
    // doit pouvoir se déconnecter.
    await fetch(`${backendUrl()}${backendPath("auth/logout")}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }).catch(() => null);
  }
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookies(response);
  return response;
}
