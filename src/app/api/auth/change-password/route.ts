import { NextResponse, type NextRequest } from "next/server";
import { backendPath, backendUnreachable, backendUrl } from "@/lib/api/backend";
import { readAccessToken, setSessionCookies } from "@/lib/auth/session";
import { authTokensSchema } from "@/lib/auth/session-user";

/**
 * Changement de mot de passe : l'API ferme les anciennes sessions et renvoie
 * de nouveaux jetons, rangés ici en cookies. Le navigateur ne reçoit que
 * l'utilisateur.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const token = await readAccessToken();
  if (token === undefined) {
    return NextResponse.json({ success: false }, { status: 401 });
  }

  let response: Response;
  try {
    response = await fetch(`${backendUrl()}${backendPath("auth/change-password")}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: await request.text(),
      cache: "no-store",
    });
  } catch {
    return backendUnreachable(request.nextUrl.pathname);
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return NextResponse.json(payload, { status: response.status });
  }
  const parsed = authTokensSchema.safeParse(payload);
  if (!parsed.success) {
    return backendUnreachable(request.nextUrl.pathname);
  }
  const result = NextResponse.json({
    success: true,
    data: { user: parsed.data.data.user },
    meta: {},
  });
  setSessionCookies(result, parsed.data.data);
  return result;
}
