import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AdminOidcService } from "./admin-oidc.service.js";
import { AdminAuthController } from "./admin-auth.controller.js";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";

@Module({
  imports: [PrismaModule],
  controllers: [AdminAuthController],
  providers: [
    AdminOidcService,
    AdminSessionGuard,
  ],
  exports: [
    AdminOidcService,
    AdminSessionGuard,
  ],
})
export class AdminAuthModule {}