import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";

import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import {
  createRemoteJWKSet,
  jwtVerify,
} from "jose";

import { PrismaService } from "../../prisma/prisma.service.js";

const TELEGRAM_ISSUER = "https://oauth.telegram.org";

const TELEGRAM_AUTHORIZATION_ENDPOINT =
  "https://oauth.telegram.org/auth";

const TELEGRAM_TOKEN_ENDPOINT =
  "https://oauth.telegram.org/token";

const TELEGRAM_JWKS = createRemoteJWKSet(
  new URL("https://oauth.telegram.org/.well-known/jwks.json"),
);

interface OidcClaims {
  sub: string;
  id?: number | string;
  name?: string;
  preferred_username?: string;
  picture?: string;
  nonce?: string;
}

interface TelegramTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  id_token: string;
}

@Injectable()
export class AdminOidcService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private getClientConfig() {
    const clientId = process.env.TELEGRAM_OIDC_CLIENT_ID?.trim();
    const clientSecret =
      process.env.TELEGRAM_OIDC_CLIENT_SECRET?.trim();
    const redirectUri =
      process.env.TELEGRAM_OIDC_REDIRECT_URI?.trim();

    if (!clientId || !clientSecret || !redirectUri) {
      throw new InternalServerErrorException(
        "Telegram OIDC is not configured.",
      );
    }

    return {
      clientId,
      clientSecret,
      redirectUri,
    };
  }

  createAuthorizationRequest() {
    const config = this.getClientConfig();

    const state = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");

    const challenge = createHash("sha256")
      .update(verifier)
      .digest("base64url");

    const authorizationUrl = new URL(
      TELEGRAM_AUTHORIZATION_ENDPOINT,
    );

    authorizationUrl.searchParams.set(
      "client_id",
      config.clientId,
    );

    authorizationUrl.searchParams.set(
      "redirect_uri",
      config.redirectUri,
    );

    authorizationUrl.searchParams.set(
      "response_type",
      "code",
    );

    authorizationUrl.searchParams.set(
      "scope",
      "openid profile",
    );

    authorizationUrl.searchParams.set("state", state);
    authorizationUrl.searchParams.set("nonce", nonce);

    authorizationUrl.searchParams.set(
      "code_challenge",
      challenge,
    );

    authorizationUrl.searchParams.set(
      "code_challenge_method",
      "S256",
    );

    return {
      url: authorizationUrl.toString(),
      state,
      nonce,
      verifier,
    };
  }

  async completeAuthorization(
    code: string,
    receivedState: string,
    expectedState: string,
    expectedNonce: string,
    verifier: string,
    ipAddress: string | null,
    userAgent: string | null,
  ) {
    if (
      !code ||
      !receivedState ||
      !expectedState ||
      !expectedNonce ||
      !verifier
    ) {
      throw new UnauthorizedException(
        "Incomplete OIDC authorization.",
      );
    }

    if (!this.safeEqual(receivedState, expectedState)) {
      throw new UnauthorizedException(
        "OIDC state validation failed.",
      );
    }

    const config = this.getClientConfig();

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      code_verifier: verifier,
    });

    const credentials = Buffer.from(
      `${config.clientId}:${config.clientSecret}`,
    ).toString("base64");

    const tokenResponse = await fetch(
      TELEGRAM_TOKEN_ENDPOINT,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body,
        signal: AbortSignal.timeout(10000),
      },
    );

    if (!tokenResponse.ok) {
      throw new UnauthorizedException(
        "Telegram token exchange failed.",
      );
    }

    const tokenData: unknown = await tokenResponse.json();

    if (
      typeof tokenData !== "object" ||
      tokenData === null
    ) {
      throw new UnauthorizedException(
        "Invalid Telegram token response.",
      );
    }

    const tokens = tokenData as TelegramTokenResponse;

    if (
      typeof tokens.id_token !== "string" ||
      !tokens.id_token
    ) {
      throw new UnauthorizedException(
        "Telegram ID token is missing.",
      );
    }

    const { payload } = await jwtVerify(
      tokens.id_token,
      TELEGRAM_JWKS,
      {
        issuer: TELEGRAM_ISSUER,
        audience: config.clientId,
        algorithms: ["RS256"],
        maxTokenAge: "5 minutes",
      },
    );

    const claims = payload as OidcClaims;

    if (
      typeof claims.nonce !== "string" ||
      !this.safeEqual(claims.nonce, expectedNonce)
    ) {
      throw new UnauthorizedException(
        "OIDC nonce validation failed.",
      );
    }

    if (
      !claims.sub ||
      !/^\d+$/.test(String(claims.id ?? claims.sub))
    ) {
      throw new UnauthorizedException(
        "Telegram account ID is invalid.",
      );
    }

    const telegramId = String(claims.id ?? claims.sub);

    const fullName =
      typeof claims.name === "string"
        ? claims.name.trim()
        : "";

    const nameParts = fullName.split(/\s+/).filter(Boolean);

    const firstName = nameParts[0] || "Telegram";
    const lastName = nameParts.slice(1).join(" ") || null;

    const username =
      typeof claims.preferred_username === "string"
        ? claims.preferred_username
        : null;

    const usernameNormalized = username?.toLowerCase() ?? null;

    const configuredSuperAdminId =
      process.env.SUPER_ADMIN_TELEGRAM_ID?.trim() || "";

    if (
      configuredSuperAdminId &&
      !/^\d+$/.test(configuredSuperAdminId)
    ) {
      throw new InternalServerErrorException(
        "SUPER_ADMIN_TELEGRAM_ID is invalid.",
      );
    }

    const isSuperAdmin =
      telegramId === configuredSuperAdminId;

    const sessionToken = randomBytes(32).toString("base64url");

    const tokenHash = createHash("sha256")
      .update(sessionToken)
      .digest("hex");

    const ttlDays = Number(
      process.env.AUTH_SESSION_TTL_DAYS || 7,
    );

    if (
      !Number.isSafeInteger(ttlDays) ||
      ttlDays < 1 ||
      ttlDays > 30
    ) {
      throw new InternalServerErrorException(
        "AUTH_SESSION_TTL_DAYS is invalid.",
      );
    }

    const expiresAt = new Date(
      Date.now() + ttlDays * 86400000,
    );

    const userId = await this.prisma.db.transaction(async (tx) => {
      const telegramUserId = BigInt(telegramId);

      const existingUser = await tx.orm.public.User
        .whereUnique({ telegramUserId })
        .first();

      let userId: string;

      if (existingUser) {
        if (existingUser.status !== "ACTIVE") {
          throw new ForbiddenException(
            "Account is blocked or unavailable.",
          );
        }

        if (
          existingUser.role !== "ADMIN" &&
          !isSuperAdmin
        ) {
          throw new ForbiddenException(
            "This Telegram account does not have administrator access.",
          );
        }

        const role = isSuperAdmin
          ? "SUPER_ADMIN" as const
          : existingUser.role;

        const updated = await tx.orm.public.User
          .whereUnique({ id: existingUser.id })
          .updateFirst({
            firstName,
            lastName,
            telegramUsername: username,
            telegramUsernameNormalized: usernameNormalized,
            role,
          });

        if (!updated) {
          throw new InternalServerErrorException(
            "Unable to update administrator.",
          );
        }

        userId = updated.id;
      } else {
        if (!isSuperAdmin) {
          throw new ForbiddenException(
            "Administrator account has not been provisioned.",
          );
        }

        const user = await tx.orm.public.User.create({
          telegramUserId,
          telegramUsername: username,
          telegramUsernameNormalized: usernameNormalized,
          firstName,
          lastName,
          role: "SUPER_ADMIN",
          status: "ACTIVE",
        });

        userId = user.id;

        await tx.orm.public.UserProfile.create({
          userId,
        });

        await tx.orm.public.UserSettings.create({
          userId,
          timezone: "UTC",
          language: "ru",
        });
      }

      await tx.orm.public.AuthSession.create({
        userId,
        sessionType: "ADMIN_OIDC",
        tokenHash,
        expiresAt,
        lastUsedAt: new Date(),
        ipAddress,
        userAgent,
      });

      return userId;
    });

    return {
      sessionToken,
      userId,
      expiresAt,
    };
  }

  async getCurrentAdmin(userId: string) {
    const user = await this.prisma.db.orm.public.User
      .whereUnique({ id: userId })
      .first();

    if (
      !user ||
      user.status !== "ACTIVE" ||
      (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")
    ) {
      throw new UnauthorizedException(
        "Administrator account is unavailable.",
      );
    }

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.telegramUsername,
      role: user.role,
    };
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.db.orm.public.AuthSession
      .whereUnique({ id: sessionId })
      .updateFirst({
        revokedAt: new Date(),
      });
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);

    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }
}