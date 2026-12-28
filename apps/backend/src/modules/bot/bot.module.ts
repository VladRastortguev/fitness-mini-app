import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";

import { BotService } from "./bot.service.js";
import { TelegramWebhookController } from "./telegram-webhook.controller.js";

@Module({
  imports: [
    PrismaModule,
  ],
  controllers: [
    TelegramWebhookController,
  ],
  providers: [
    BotService,
  ],
  exports: [
    BotService,
  ],
})
export class BotModule {}