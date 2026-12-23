import { NextResponse, type NextRequest } from "next/server";
import * as z from "zod";
import { backendPath, backendUnreachable, backendUrl } from "@/lib/api/backend";
import { setAccessCookie, readAccessToken } from "@/lib/auth/session";
import { sessionUserSchema } from "@/lib/auth/session-user";

const attachedSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string().min(1),
    accessTokenExpiresIn: z.number().int().positive(),
    user: sessionUserSchema,
  }),
});

/**
 * Rattacher cet appareil : pour qui était déjà connecté avant l'arrivée des appareils. L'API refait
 * seulement le jeton d'accès (la session et le jeton de renouvellement ne changent pas) : on range
 * le nouveau jeton en cookie et on ne renvoie au navigateur que l'utilisateur.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const token = await readAccessToken();
  if (token === undefined) {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  let response: Response;
  try {
    response = await fetch(`${backendUrl()}${backendPath("auth/attach-device")}`, {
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
  const parsed = attachedSchema.safeParse(payload);
  if (!parsed.success) {
    return backendUnreachable(request.nextUrl.pathname);
  }
  const result = NextResponse.json({
    success: true,
    data: { user: parsed.data.data.user },
    meta: {},
  });
  setAccessCookie(result, parsed.data.data);
  return result;
}
