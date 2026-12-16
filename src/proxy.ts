import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/cookies";

/**
 * Garde de navigation (fichier `proxy.ts` de Next 16, ex-`middleware.ts` ;
 * à ne pas confondre avec le proxy d'API `app/api/[...chemin]`).
 *
 * Redirige vers /connexion avant le rendu si aucune session n'existe. Ne vérifie
 * que la présence d'un cookie, jamais la validité du jeton : l'API reste seule
 * juge. Les deux cookies comptent : le jeton d'accès dure 15 minutes, pas la
 * session.
 */
const PUBLIC_PREFIXES = ["/connexion"];

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const hasSession =
    request.cookies.has(ACCESS_COOKIE) || request.cookies.has(REFRESH_COOKIE);

  if (!isPublic && !hasSession) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  if (isPublic && hasSession) {
    return NextResponse.redirect(new URL("/accueil", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Ni l'API, ni les fichiers de Next, ni aucun fichier public (tout chemin avec une
  // extension) : redirigé vers /connexion, /sw.js ne pourrait pas s'installer.
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
