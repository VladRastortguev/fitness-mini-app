import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { AuthModule } from "../auth/auth.module.js";

import { CycleController } from "./cycle.controller.js";
import { CycleService } from "./cycle.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],
  controllers: [
    CycleController,
  ],
  providers: [
    CycleService,
  ],
  exports: [
    CycleService,
  ],
})
export class CycleModule {}