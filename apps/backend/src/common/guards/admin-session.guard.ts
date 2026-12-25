import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import { createHash } from "node:crypto";

import { PrismaService } from "../../prisma/prisma.service.js";

import { readCookie } from "../auth/cookie.utils.js";

import type {
  AuthenticatedRequest,
} from "../auth/auth.types.js";

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    // Проверяем Origin на всех изменяющих запросах.
    if (
      !["GET", "HEAD", "OPTIONS"].includes(request.method)
    ) {
      const allowedOrigins = (
        process.env.FRONTEND_ORIGIN ||
        "http://127.0.0.1:5173"
      )
        .split(",")
        .map((item) => item.trim());

      const origin = request.headers.origin;

      if (!origin || !allowedOrigins.includes(origin)) {
        throw new ForbiddenException(
          "Invalid request origin.",
        );
      }
    }

    const cookieName =
      process.env.ADMIN_SESSION_COOKIE_NAME ||
      "fitness_admin_session";

    const rawToken = readCookie(request, cookieName);

    if (!rawToken) {
      throw new UnauthorizedException(
        "Administrator session is required.",
      );
    }

    const tokenHash = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const session = await this.prisma.db.orm.public.AuthSession
      .whereUnique({ tokenHash })
      .first();

    if (
      !session ||
      session.sessionType !== "ADMIN_OIDC" ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException(
        "Administrator session is invalid.",
      );
    }

    const user = await this.prisma.db.orm.public.User
      .whereUnique({ id: session.userId })
      .first();

    if (!user || user.status !== "ACTIVE") {
      throw new UnauthorizedException(
        "Administrator account is unavailable.",
      );
    }

    if (
      user.role !== "ADMIN" &&
      user.role !== "SUPER_ADMIN"
    ) {
      throw new ForbiddenException(
        "Administrator access is required.",
      );
    }

    request.auth = {
      userId: user.id,
      sessionId: session.id,
      role: user.role,
    };

    return true;
  }
}