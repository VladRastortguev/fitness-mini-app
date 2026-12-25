import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AuthGuard } from "../../common/guards/auth.guard.js";

import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { TelegramInitDataService } from "./telegram-init-data.service.js";

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    TelegramInitDataService,
    AuthGuard,
  ],
  exports: [
    AuthService,
    AuthGuard,
  ],
})
export class AuthModule {}