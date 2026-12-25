import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { UpdateUserRoleDto } from "./dto/update-user-role.dto.js";

@Injectable()
export class AdminAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async updateUserRole(
    actor: AuthContext,
    targetUserId: string,
    dto: UpdateUserRoleDto,
  ) {
    const targetUser = await this.prisma.db.orm.public.User
      .whereUnique({ id: targetUserId })
      .first();

    if (!targetUser) {
      throw new NotFoundException("User not found.");
    }

    if (targetUser.role === "SUPER_ADMIN") {
      throw new ConflictException(
        "SUPER_ADMIN role cannot be changed through this endpoint.",
      );
    }

    if (targetUser.role === dto.role) {
      return {
        userId: targetUser.id,
        role: targetUser.role,
        changed: false,
      };
    }

    await this.prisma.db.transaction(async (tx) => {
      const updatedUser = await tx.orm.public.User
        .whereUnique({ id: targetUser.id })
        .updateFirst({
          role: dto.role,
        });

      if (!updatedUser) {
        throw new NotFoundException("User not found.");
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "USER_ROLE_CHANGED",
        entityType: "USER",
        entityId: targetUser.id,
        beforeData: {
          role: targetUser.role,
        },
        afterData: {
          role: dto.role,
        },
      });
    });

    return {
      userId: targetUser.id,
      role: dto.role,
      changed: true,
    };
  }
}