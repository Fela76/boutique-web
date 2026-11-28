/**
 * Cookies de session. Ils sont `httpOnly` : le JavaScript de la page ne peut
 * jamais lire un jeton (ADR-0001). Seuls les Route Handlers de `app/api/` et
 * `proxy.ts` les manipulent, côté serveur.
 */
export const ACCESS_COOKIE = "boutique_token";
export const REFRESH_COOKIE = "boutique_refresh";

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
}

export function cookieOptions(maxAgeSeconds: number): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(0, Math.floor(maxAgeSeconds)),
  };
}
