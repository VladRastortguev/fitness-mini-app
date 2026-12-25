import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { AdminAuthModule } from "../admin-auth/admin-auth.module.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import { AdminAccessController } from "./admin-access.controller.js";
import { AdminAccessService } from "./admin-access.service.js";

@Module({
  imports: [
    PrismaModule,
    AdminAuthModule,
  ],
  controllers: [AdminAccessController],
  providers: [
    AdminAccessService,
    RolesGuard,
  ],
})
export class AdminAccessModule {}