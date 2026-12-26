import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AuthModule } from "../auth/auth.module.js";
import { AdminAuthModule } from "../admin-auth/admin-auth.module.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import {
  AdminMediaController,
  MediaController,
} from "./media.controller.js";

import { MediaService } from "./media.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminAuthModule,
  ],
  controllers: [
    MediaController,
    AdminMediaController,
  ],
  providers: [
    MediaService,
    RolesGuard,
  ],
  exports: [
    MediaService,
  ],
})
export class MediaModule {}