import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import { createHash } from "node:crypto";

import { PrismaService } from "../../prisma/prisma.service.js";

import type { AuthenticatedRequest } from "../auth/auth.types.js";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Authorization token is required.");
    }

    const rawToken = authorization.slice(7).trim();

    if (!rawToken || rawToken.length > 256) {
      throw new UnauthorizedException("Invalid authorization token.");
    }

    const tokenHash = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const session = await this.prisma.db.orm.public.AuthSession
      .whereUnique({ tokenHash })
      .first();

    if (!session) {
      throw new UnauthorizedException("Session not found.");
    }

    if (session.sessionType !== "MINI_APP") {
      throw new UnauthorizedException(
        "Invalid session type.",
      );
    }

    if (session.revokedAt !== null) {
      throw new UnauthorizedException("Session has been revoked.");
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException("Session has expired.");
    }

    const user = await this.prisma.db.orm.public.User
      .whereUnique({ id: session.userId })
      .first();

    if (!user || user.status !== "ACTIVE") {
      throw new UnauthorizedException("User is unavailable.");
    }

    request.auth = {
      userId: user.id,
      sessionId: session.id,
      role: user.role,
    };

    return true;
  }
}