import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AuthModule } from "../auth/auth.module.js";

import { WorkoutSessionsController } from "./workout-sessions.controller.js";

import { WorkoutSessionsService } from "./workout-sessions.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    WorkoutSessionsController,
  ],

  providers: [
    WorkoutSessionsService,
  ],

  exports: [
    WorkoutSessionsService,
  ],
})
export class WorkoutSessionsModule {}