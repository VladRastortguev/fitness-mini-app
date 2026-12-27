import { Module } from "@nestjs/common";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";

import { PrismaModule } from "./prisma/prisma.module.js";

import { AuthModule } from "./modules/auth/auth.module.js";
import { ProfileModule } from "./modules/profile/profile.module.js";

import { AdminAuthModule } from "./modules/admin-auth/admin-auth.module.js";
import { AdminModule } from "./modules/admin/admin.module.js";
import { AdminAccessModule } from "./modules/admin-access/admin-access.module.js";

import { ExercisesModule } from "./modules/exercises/exercises.module.js";
import { ProgramsModule } from "./modules/programs/programs.module.js";
import { UserProgramsModule } from "./modules/user-programs/user-programs.module.js";
import { WorkoutSessionsModule } from "./modules/workout-sessions/workout-sessions.module.js";
import { MeasurementsModule } from "./modules/measurements/measurements.module.js";

@Module({
  imports: [
    PrismaModule,

    AuthModule,
    ProfileModule,

    AdminAuthModule,
    AdminModule,
    AdminAccessModule,

    ExercisesModule,
    ProgramsModule,
    UserProgramsModule,
    WorkoutSessionsModule,
    MeasurementsModule,
  ],
  controllers: [
    AppController,
  ],
  providers: [
    AppService,
  ],
})
export class AppModule {}