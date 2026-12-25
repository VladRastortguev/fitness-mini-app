import type {
  CookieOptions,
  Request,
  Response,
} from "express";

export function readCookie(
  request: Request,
  name: string,
): string | null {
  const cookieHeader = request.headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = part.slice(0, separatorIndex).trim();
    const value = part.slice(separatorIndex + 1).trim();

    if (key === name) {
      try {
        return decodeURIComponent(value);
      } catch {
        return null;
      }
    }
  }

  return null;
}

export function getAdminCookieOptions(): CookieOptions {
  const options: CookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };

  const domain = process.env.ADMIN_SESSION_COOKIE_DOMAIN?.trim();

  if (domain) {
    options.domain = domain;
  }

  return options;
}

export function setAdminSessionCookie(
  response: Response,
  token: string,
  maxAgeSeconds: number,
): void {
  const name =
    process.env.ADMIN_SESSION_COOKIE_NAME ||
    "fitness_admin_session";

  response.cookie(name, token, {
    ...getAdminCookieOptions(),
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearAdminSessionCookie(
  response: Response,
): void {
  const name =
    process.env.ADMIN_SESSION_COOKIE_NAME ||
    "fitness_admin_session";

  response.clearCookie(name, getAdminCookieOptions());
}

export function clearOidcCookies(response: Response): void {
  const options: CookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };

  response.clearCookie("fitness_oidc_state", options);
  response.clearCookie("fitness_oidc_nonce", options);
  response.clearCookie("fitness_oidc_verifier", options);
}