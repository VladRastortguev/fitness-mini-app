import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { AdminAuthModule } from "../admin-auth/admin-auth.module.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import { AdminUsersController } from "./admin-users.controller.js";
import { AdminDashboardController } from "./admin-dashboard.controller.js";
import { AdminTasksController } from "./admin-tasks.controller.js";
import { AdminModerationController } from "./admin-moderation.controller.js";

import { AdminUsersService } from "./admin-users.service.js";
import { AdminDashboardService } from "./admin-dashboard.service.js";
import { AdminTasksService } from "./admin-tasks.service.js";
import { AdminModerationService } from "./admin-moderation.service.js";

import { ProgramsModule } from "../programs/programs.module.js";

@Module({
  imports: [
    PrismaModule,
    AdminAuthModule,
    ProgramsModule,
  ],
  controllers: [
    AdminUsersController,
    AdminDashboardController,
    AdminTasksController,
    AdminModerationController,
  ],
  providers: [
    RolesGuard,
    AdminUsersService,
    AdminDashboardService,
    AdminTasksService,
    AdminModerationService,
  ],
})
export class AdminModule {}