import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { AdminUsersQueryDto } from "./dto/admin-users-query.dto.js";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto.js";
import { UpdateUserRoleDto } from "../admin-access/dto/update-user-role.dto.js";

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async listUsers(query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const search = query.q
      ?.trim()
      .replace(/^@/, "")
      .toLowerCase();

    const filters = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const base = this.prisma.db.orm.public.User
      .where(filters);

    const filtered = search
      ? base.where((user) =>
          user.telegramUsernameNormalized.ilike(
            `%${search}%`,
          ),
        )
      : base;

    const [users, aggregate] = await Promise.all([
      filtered
        .select(
          "id",
          "telegramUserId",
          "telegramUsername",
          "firstName",
          "lastName",
          "role",
          "status",
          "createdAt",
        )
        .orderBy((user) => user.createdAt.desc())
        .limit(limit)
        .offset(offset)
        .all(),

      filtered.aggregate((agg) => ({
        total: agg.count(),
      })),
    ]);

    return {
      items: users.map((user) => ({
        ...user,
        telegramUserId: user.telegramUserId.toString(),
      })),
      pagination: {
        page,
        limit,
        total: aggregate.total,
        totalPages: Math.ceil(aggregate.total / limit),
      },
    };
  }

  async getUser(userId: string) {
    const user = await this.prisma.db.orm.public.User
      .whereUnique({ id: userId })
      .first();

    if (!user) {
      throw new NotFoundException("User not found.");
    }

    // Не возвращаем CycleSettings, MenstrualPeriod,
    // FoodDiaryEntry и другие приватные данные.
    return {
      id: user.id,
      telegramUserId: user.telegramUserId.toString(),
      telegramUsername: user.telegramUsername,
      firstName: user.firstName,
      lastName: user.lastName,
      languageCode: user.languageCode,
      role: user.role,
      status: user.status,
      botStartedAt: user.botStartedAt,
      createdAt: user.createdAt,
    };
  }

  async updateStatus(
    actor: AuthContext,
    userId: string,
    dto: UpdateUserStatusDto,
  ) {
    if (actor.userId === userId) {
      throw new ConflictException(
        "You cannot change your own account status.",
      );
    }

    const target = await this.prisma.db.orm.public.User
      .whereUnique({ id: userId })
      .first();

    if (!target) {
      throw new NotFoundException("User not found.");
    }

    if (target.role === "SUPER_ADMIN") {
      throw new ForbiddenException(
        "SUPER_ADMIN account cannot be blocked here.",
      );
    }

    if (
      target.role === "ADMIN" &&
      actor.role !== "SUPER_ADMIN"
    ) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can change another administrator status.",
      );
    }

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.User
        .whereUnique({ id: userId })
        .updateFirst({
          status: dto.status,
        });

      if (!updated) {
        throw new NotFoundException("User not found.");
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "USER_STATUS_CHANGED",
        entityType: "USER",
        entityId: userId,
        beforeData: {
          status: target.status,
        },
        afterData: {
          status: dto.status,
        },
      });
    });

    return {
      userId,
      status: dto.status,
      changed: target.status !== dto.status,
    };
  }

  async updateRole(
    actor: AuthContext,
    userId: string,
    dto: UpdateUserRoleDto,
  ) {
    if (actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can manage administrator roles.",
      );
    }

    if (actor.userId === userId) {
      throw new ConflictException(
        "You cannot change your own role.",
      );
    }

    const target = await this.prisma.db.orm.public.User
      .whereUnique({ id: userId })
      .first();

    if (!target) {
      throw new NotFoundException("User not found.");
    }

    if (target.role === "SUPER_ADMIN") {
      throw new ConflictException(
        "SUPER_ADMIN role cannot be changed through this endpoint.",
      );
    }

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.User
        .whereUnique({ id: userId })
        .updateFirst({
          role: dto.role,
        });

      if (!updated) {
        throw new NotFoundException("User not found.");
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "USER_ROLE_CHANGED",
        entityType: "USER",
        entityId: userId,
        beforeData: {
          role: target.role,
        },
        afterData: {
          role: dto.role,
        },
      });
    });

    return {
      userId,
      role: dto.role,
      changed: target.role !== dto.role,
    };
  }
}