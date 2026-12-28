import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { BotModule } from "../bot/bot.module.js";

import { NotificationsController } from "./notifications.controller.js";
import { NotificationsService } from "./notifications.service.js";
import { PgBossService } from "./pg-boss.service.js";
import { NotificationJobsService } from "./notification-jobs.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    BotModule,
  ],
  controllers: [
    NotificationsController,
  ],
  providers: [
    NotificationsService,
    PgBossService,
    NotificationJobsService,
  ],
  exports: [
    NotificationsService,
  ],
})
export class NotificationsModule {}