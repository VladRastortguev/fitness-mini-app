import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AuthModule } from "../auth/auth.module.js";

import { UserProgramsController } from "./user-programs.controller.js";

import { UserProgramsService } from "./user-programs.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    UserProgramsController,
  ],

  providers: [
    UserProgramsService,
  ],

  exports: [
    UserProgramsService,
  ],
})
export class UserProgramsModule {}