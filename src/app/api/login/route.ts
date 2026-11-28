import { NextResponse, type NextRequest } from "next/server";
import { backendPath, backendUnreachable, backendUrl } from "@/lib/api/backend";
import { setSessionCookies } from "@/lib/auth/session";
import { authTokensSchema } from "@/lib/auth/session-user";

/**
 * Connexion : relaie vers l'API, range les jetons en cookies `httpOnly` et ne
 * renvoie au navigateur que l'utilisateur. Les jetons ne quittent jamais le
 * serveur Next.js.
 */
export async function POST(request: NextRequest): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${backendUrl()}${backendPath("auth/login")}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
