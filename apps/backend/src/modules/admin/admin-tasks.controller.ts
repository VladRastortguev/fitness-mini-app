import {
  Controller,
  Get,
  Patch,
  Param,
  ParseUUIDPipe,
  Body,
  UseGuards,
} from "@nestjs/common";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import type { AuthContext } from "../../common/auth/auth.types.js";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

import { AdminTasksService } from "./admin-tasks.service.js";
import { UpdateAdminTaskDto } from "./dto/update-admin-task.dto.js";

@Controller("admin")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminTasksController {
  constructor(
    private readonly adminTasksService: AdminTasksService,
  ) {}

  @Get("tasks")
  async listTasks() {
    return this.adminTasksService.listTasks();
  }

  @Patch("tasks/:taskId/assign")
  async assignTask(
    @CurrentAuth() auth: AuthContext,
    @Param("taskId", new ParseUUIDPipe({ version: "4" }))
    taskId: string,
  ) {
    return this.adminTasksService.assignTask(
      auth,
      taskId,
    );
  }

  @Patch("tasks/:taskId/status")
  async updateTaskStatus(
    @Param("taskId", new ParseUUIDPipe({ version: "4" }))
    taskId: string,
    @Body() dto: UpdateAdminTaskDto,
  ) {
    return this.adminTasksService.updateTaskStatus(
      taskId,
      dto,
    );
  }

  @Get("notifications")
  async listNotifications(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.adminTasksService.listNotifications(
      auth.userId,
    );
  }

  @Patch("notifications/:notificationId/read")
  async markNotificationRead(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "notificationId",
      new ParseUUIDPipe({ version: "4" }),
    )
    notificationId: string,
  ) {
    return this.adminTasksService.markNotificationRead(
      auth.userId,
      notificationId,
    );
  }
}