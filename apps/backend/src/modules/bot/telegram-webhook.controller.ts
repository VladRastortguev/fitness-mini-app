import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  Post,
} from "@nestjs/common";

import type { Update } from "grammy/types";


import { BotService } from "./bot.service.js";

@Controller("webhooks/telegram")
export class TelegramWebhookController {
  constructor(
    private readonly botService: BotService,
  ) {}

  @Post()
  async receive(
    @Headers("x-telegram-bot-api-secret-token")
    secret: string | undefined,

    @Body()
    update: Update,
  ) {
    const expected =
      process.env.TELEGRAM_WEBHOOK_SECRET;

    if (
      !expected ||
      !secret ||
      secret !== expected
    ) {
      throw new ForbiddenException(
        "Invalid Telegram webhook secret.",
      );
    }

    if (
      (process.env.TELEGRAM_BOT_MODE || "long_polling") !==
      "webhook"
    ) {
      throw new ForbiddenException(
        "Webhook mode is disabled.",
      );
    }

    await this.botService.handleUpdate(update);

    return {
      ok: true,
    };
  }
}