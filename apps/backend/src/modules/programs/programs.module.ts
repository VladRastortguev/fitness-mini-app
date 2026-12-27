import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AuthModule } from "../auth/auth.module.js";

import { AdminAuthModule } from "../admin-auth/admin-auth.module.js";

import { MediaModule } from "../media/media.module.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import { ProgramsController } from "./programs.controller.js";

import { MyProgramsController } from "./my-programs.controller.js";

import { AdminProgramsController } from "./admin-programs.controller.js";

import { ProgramsService } from "./programs.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminAuthModule,
    MediaModule,
  ],

  controllers: [
    ProgramsController,
    MyProgramsController,
    AdminProgramsController,
  ],

  providers: [
    ProgramsService,
    RolesGuard,
  ],

  exports: [
    ProgramsService,
  ],
})
export class ProgramsModule {}