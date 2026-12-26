import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { AuthModule } from "../auth/auth.module.js";
import { AdminAuthModule } from "../admin-auth/admin-auth.module.js";
import { MediaModule } from "../media/media.module.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import {
  ExerciseDictionaryController,
  ExercisesController,
  MyExercisesController,
} from "./exercises.controller.js";

import { AdminExercisesController } from "./admin-exercises.controller.js";

import { ExercisesService } from "./exercises.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminAuthModule,
    MediaModule,
  ],
  controllers: [
    ExerciseDictionaryController,
    ExercisesController,
    MyExercisesController,
    AdminExercisesController,
  ],
  providers: [
    ExercisesService,
    RolesGuard,
  ],
})
export class ExercisesModule {}