import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";

import {
  createHash,
  randomBytes,
} from "node:crypto";

import { PrismaService } from "../../prisma/prisma.service.js";

import { TelegramInitDataService } from "./telegram-init-data.service.js";

export interface AuthRequestMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramInitData: TelegramInitDataService,
  ) {}

  async authenticateTelegram(
    initData: string,
    timezone: string | undefined,
    metadata: AuthRequestMetadata,
  ) {
    const telegramUser = this.telegramInitData.verify(initData);

    const telegramUserId = BigInt(telegramUser.id);

    const configuredSuperAdminId =
      process.env.SUPER_ADMIN_TELEGRAM_ID?.trim() || "";

    if (
      configuredSuperAdminId &&
      !/^\d+$/.test(configuredSuperAdminId)
    ) {
      throw new InternalServerErrorException(
        "SUPER_ADMIN_TELEGRAM_ID must contain only digits.",
      );
    }

    const isSuperAdmin =
      configuredSuperAdminId === telegramUser.id;

    const resolvedTimezone = this.resolveTimezone(timezone);

    const sessionToken = randomBytes(32).toString("base64url");

    const tokenHash = createHash("sha256")
      .update(sessionToken)
      .digest("hex");

    const sessionTtlDays = Number(
      process.env.AUTH_SESSION_TTL_DAYS || 7,
    );

    if (
      !Number.isSafeInteger(sessionTtlDays) ||
      sessionTtlDays < 1 ||
      sessionTtlDays > 30
    ) {
      throw new InternalServerErrorException(
        "AUTH_SESSION_TTL_DAYS must be between 1 and 30.",
      );
    }

    const expiresAt = new Date(
      Date.now() + sessionTtlDays * 24 * 60 * 60 * 1000,
    );

    const result = await this.prisma.db.transaction(async (tx) => {
      const existingUser = await tx.orm.public.User
        .whereUnique({ telegramUserId })
        .first();

      let user;

      if (existingUser) {
        if (existingUser.status !== "ACTIVE") {
          throw new ForbiddenException(
            "Your account is unavailable.",
          );
        }

        const updateData = {
          telegramUsername: telegramUser.username,
          telegramUsernameNormalized:
            telegramUser.username?.toLowerCase() ?? null,
          firstName: telegramUser.firstName,
          lastName: telegramUser.lastName,
          languageCode: telegramUser.languageCode,
          ...(isSuperAdmin
            ? { role: "SUPER_ADMIN" as const }
            : {}),
        };

        user = await tx.orm.public.User
          .whereUnique({ id: existingUser.id })
          .updateFirst(updateData);

        if (!user) {
          throw new InternalServerErrorException(
            "Unable to update Telegram user.",
          );
        }
      } else {
        user = await tx.orm.public.User.create({
          telegramUserId,
          telegramUsername: telegramUser.username,
          telegramUsernameNormalized:
            telegramUser.username?.toLowerCase() ?? null,
          firstName: telegramUser.firstName,
          lastName: telegramUser.lastName,
          languageCode: telegramUser.languageCode,
          role: isSuperAdmin ? "SUPER_ADMIN" : "USER",
          status: "ACTIVE",
        });
      }

      // Гарантируем наличие профиля.
      const existingProfile = await tx.orm.public.UserProfile
        .whereUnique({ userId: user.id })
        .first();

      if (!existingProfile) {
        await tx.orm.public.UserProfile.create({
          userId: user.id,
        });
      }

      // Гарантируем наличие настроек.
      const existingSettings = await tx.orm.public.UserSettings
        .whereUnique({ userId: user.id })
        .first();

      if (!existingSettings) {
        await tx.orm.public.UserSettings.create({
          userId: user.id,
          timezone: resolvedTimezone,
          language: telegramUser.languageCode || "ru",
        });
      }

      // Создаём серверную сессию.
      const session = await tx.orm.public.AuthSession.create({
        userId: user.id,
        sessionType: "MINI_APP",
        tokenHash,
        expiresAt,
        lastUsedAt: new Date(),
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
      });

      return {
        user,
        sessionId: session.id,
      };
    });

    return {
      accessToken: sessionToken,
      tokenType: "Bearer",
      expiresAt: expiresAt.toISOString(),
      user: this.serializeUser(result.user),
    };
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.db.orm.public.User
      .whereUnique({ id: userId })
      .first();

    if (!user || user.status !== "ACTIVE") {
      throw new UnauthorizedException("User is unavailable.");
    }

    return this.serializeUser(user);
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.db.orm.public.AuthSession
      .whereUnique({ id: sessionId })
      .updateFirst({
        revokedAt: new Date(),
      });
  }

  private resolveTimezone(timezone: string | undefined): string {
    if (!timezone) {
      return "UTC";
    }

    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
      });

      return timezone;
    } catch {
      return "UTC";
    }
  }

  private serializeUser(user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    telegramUsername: string | null;
    languageCode: string | null;
    role: "USER" | "ADMIN" | "SUPER_ADMIN";
    status: string;
  }) {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.telegramUsername,
      languageCode: user.languageCode,
      role: user.role,
      status: user.status,
    };
  }
}