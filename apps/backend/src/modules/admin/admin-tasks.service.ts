import {
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { UpdateAdminTaskDto } from "./dto/update-admin-task.dto.js";

@Injectable()
export class AdminTasksService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async listTasks() {
    return this.prisma.db.orm.public.AdminTask
      .include("items")
      .orderBy((task) => task.createdAt.desc())
      .limit(100)
      .all();
  }

  async assignTask(
    actor: AuthContext,
    taskId: string,
  ) {
    const task = await this.prisma.db.orm.public.AdminTask
      .whereUnique({ id: taskId })
      .first();

    if (!task) {
      throw new NotFoundException("Admin task not found.");
    }

    const updated = await this.prisma.db.orm.public.AdminTask
      .whereUnique({ id: taskId })
      .updateFirst({
        assignedAdminId: actor.userId,
        status:
          task.status === "OPEN"
            ? "IN_PROGRESS"
            : task.status,
      });

    if (!updated) {
      throw new NotFoundException("Admin task not found.");
    }

    return updated;
  }

  async updateTaskStatus(
    taskId: string,
    dto: UpdateAdminTaskDto,
  ) {
    const task = await this.prisma.db.orm.public.AdminTask
      .whereUnique({ id: taskId })
      .first();

    if (!task) {
      throw new NotFoundException("Admin task not found.");
    }

    const resolvedAt =
      dto.status === "RESOLVED" ||
      dto.status === "DISMISSED"
        ? new Date()
        : null;

    const updated = await this.prisma.db.orm.public.AdminTask
      .whereUnique({ id: taskId })
      .updateFirst({
        status: dto.status,
        resolvedAt,
      });

    if (!updated) {
      throw new NotFoundException("Admin task not found.");
    }

    return updated;
  }

  async listNotifications(adminId: string) {
    return this.prisma.db.orm.public.AdminNotification
      .where({ adminId })
      .orderBy((notification) => notification.createdAt.desc())
      .limit(100)
      .all();
  }

  async markNotificationRead(
    adminId: string,
    notificationId: string,
  ) {
    const updated = await this.prisma.db.orm.public.AdminNotification
      .where({
        id: notificationId,
        adminId,
      })
      .updateFirst({
        readAt: new Date(),
      });

    if (!updated) {
      throw new NotFoundException(
        "Notification not found.",
      );
    }

    return {
      success: true,
      notificationId,
    };
  }
}