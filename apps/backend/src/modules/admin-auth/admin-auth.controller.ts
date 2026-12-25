import {
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  ForbiddenException,
  UseGuards,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";

import type {
  Request,
  Response,
} from "express";

import {
  AdminOidcService,
} from "./admin-oidc.service.js";

import {
  AdminSessionGuard,
} from "../../common/guards/admin-session.guard.js";

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import {
  clearAdminSessionCookie,
  clearOidcCookies,
  getAdminCookieOptions,
  setAdminSessionCookie,
} from "../../common/auth/cookie.utils.js";

@Controller("admin-auth")
export class AdminAuthController {
  constructor(
    private readonly adminOidcService: AdminOidcService,
  ) {}

  @Get("login")
  login(@Res() response: Response) {
    const authorization =
      this.adminOidcService.createAuthorizationRequest();

    const ttlSeconds = Number(
      process.env.ADMIN_OIDC_TRANSACTION_TTL_SECONDS || 300,
    );

    if (
      !Number.isSafeInteger(ttlSeconds) ||
      ttlSeconds < 60 ||
      ttlSeconds > 600
    ) {
      throw new Error(
        "ADMIN_OIDC_TRANSACTION_TTL_SECONDS must be between 60 and 600.",
      );
    }

    const options = {
      ...getAdminCookieOptions(),
      maxAge: ttlSeconds * 1000,
    };

    response.cookie(
      "fitness_oidc_state",
      authorization.state,
      options,
    );

    response.cookie(
      "fitness_oidc_nonce",
      authorization.nonce,
      options,
    );

    response.cookie(
      "fitness_oidc_verifier",
      authorization.verifier,
      options,
    );

    return response.redirect(302, authorization.url);
  }

  @Get("callback")
  async callback(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Query("error") oauthError: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const stateCookie = this.readRequestCookie(
      request,
      "fitness_oidc_state",
    );

    const nonceCookie = this.readRequestCookie(
      request,
      "fitness_oidc_nonce",
    );

    const verifierCookie = this.readRequestCookie(
      request,
      "fitness_oidc_verifier",
    );

    try {
      if (oauthError) {
        throw new UnauthorizedException(
          "Telegram authorization was cancelled.",
        );
      }

      const result =
        await this.adminOidcService.completeAuthorization(
          code ?? "",
          state ?? "",
          stateCookie ?? "",
          nonceCookie ?? "",
          verifierCookie ?? "",
          request.ip ?? null,
          request.get("user-agent") ?? null,
        );

      const maxAgeSeconds = Math.max(
        1,
        Math.floor(
          (result.expiresAt.getTime() - Date.now()) / 1000,
        ),
      );

      setAdminSessionCookie(
        response,
        result.sessionToken,
        maxAgeSeconds,
      );

      clearOidcCookies(response);

      return response.redirect(
        302,
        this.getAdminFrontendUrl(),
      );
    } catch (error) {
      console.error(
        "[Admin OIDC] Authorization failed:",
        error instanceof Error ? error.message : error,
      );

      clearOidcCookies(response);
      clearAdminSessionCookie(response);

      const reason =
        error instanceof ForbiddenException
          ? "not_admin"
          : "login_failed";

      return response.redirect(
        302,
        this.getAdminFrontendUrl(reason),
      );
    }
  }

  @Get("me")
  @UseGuards(AdminSessionGuard)
  async getMe(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.adminOidcService.getCurrentAdmin(
      auth.userId,
    );
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AdminSessionGuard)
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.adminOidcService.revokeSession(
      auth.sessionId,
    );

    clearAdminSessionCookie(response);

    return {
      success: true,
    };
  }

  private getAdminFrontendUrl(error?: string): string {
    const configured =
      process.env.ADMIN_FRONTEND_URL?.trim();

    if (!configured) {
      throw new Error(
        "ADMIN_FRONTEND_URL is not configured.",
      );
    }

    const url = new URL(configured);

    if (error) {
      url.searchParams.set("error", error);
    }

    return url.toString();
  }

  private readRequestCookie(
    request: Request,
    name: string,
  ): string | null {
    const header = request.headers.cookie;

    if (!header) {
      return null;
    }

    for (const item of header.split(";")) {
      const separator = item.indexOf("=");

      if (separator < 0) {
        continue;
      }

      const key = item.slice(0, separator).trim();
      const value = item.slice(separator + 1).trim();

      if (key === name) {
        return value;
      }
    }

    return null;
  }
}