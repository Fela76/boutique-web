import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { ACCESS_COOKIE, cookieOptions, REFRESH_COOKIE } from "./cookies";
import type { AuthTokens } from "./session-user";

/** Côté serveur : lit les jetons des cookies de la requête en cours. */
export async function readAccessToken(): Promise<string | undefined> {
  return (await cookies()).get(ACCESS_COOKIE)?.value;
}

export async function readRefreshToken(): Promise<string | undefined> {
  return (await cookies()).get(REFRESH_COOKIE)?.value;
}

type Tokens = Pick<
  AuthTokens,
  "accessToken" | "accessTokenExpiresIn" | "refreshToken" | "refreshTokenExpiresAt"
>;

export function setSessionCookies(response: NextResponse, tokens: Tokens): void {
  response.cookies.set(
    ACCESS_COOKIE,
    tokens.accessToken,
    cookieOptions(tokens.accessTokenExpiresIn),
  );
  const refreshSeconds = (Date.parse(tokens.refreshTokenExpiresAt) - Date.now()) / 1000;
  response.cookies.set(
    REFRESH_COOKIE,
    tokens.refreshToken,
    cookieOptions(Number.isFinite(refreshSeconds) ? refreshSeconds : 0),
  );
}

/** Seul le jeton d'accès change (rattachement à un appareil) : la session et le renouvellement restent. */
export function setAccessCookie(
  response: NextResponse,
  tokens: Pick<AuthTokens, "accessToken" | "accessTokenExpiresIn">,
): void {
  response.cookies.set(
    ACCESS_COOKIE,
    tokens.accessToken,
    cookieOptions(tokens.accessTokenExpiresIn),
  );
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, "", cookieOptions(0));
  response.cookies.set(REFRESH_COOKIE, "", cookieOptions(0));
}
