import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  ServiceUnavailableException,
} from "@nestjs/common";

import {
  Bot,
  InlineKeyboard,
} from "grammy";

import type { Update } from "grammy/types";

import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class BotService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(BotService.name);

  private bot: Bot | null = null;

  constructor(
    private readonly prisma: PrismaService,
  ) {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();

    if (!token) {
      this.logger.warn(
        "TELEGRAM_BOT_TOKEN is not configured. Bot remains disabled.",
      );

      return;
    }

    this.bot = new Bot(token);

    this.registerHandlers();
  }

  private registerHandlers() {
    if (!this.bot) return;

    this.bot.command("start", async (ctx) => {
      if (!ctx.from || ctx.chat.type !== "private") {
        return;
      }

      const telegramUserId = BigInt(ctx.from.id);
      const telegramChatId = BigInt(ctx.chat.id);

      const db = this.prisma.db.orm.public;

      const user = await db.User
        .whereUnique({ telegramUserId })
        .first();

      if (user) {
        await db.User
          .whereUnique({ id: user.id })
          .updateFirst({
            telegramChatId,
            botStartedAt: new Date(),
            telegramUsername:
              ctx.from.username ?? null,
            telegramUsernameNormalized:
              ctx.from.username?.toLowerCase() ?? null,
            firstName: ctx.from.first_name,
            lastName: ctx.from.last_name ?? null,
          });
      } else {
        await db.User.create({
          telegramUserId,
          telegramChatId,
          botStartedAt: new Date(),
          telegramUsername:
            ctx.from.username ?? null,
          telegramUsernameNormalized:
            ctx.from.username?.toLowerCase() ?? null,
          firstName: ctx.from.first_name,
          lastName: ctx.from.last_name ?? null,
          role: "USER",
          status: "ACTIVE",
        });
      }

      const appUrl =
        process.env.TELEGRAM_WEBAPP_URL?.trim();

      if (appUrl) {
        const keyboard = new InlineKeyboard()
          .webApp(
            "Открыть Fitness",
            appUrl,
          );

        await ctx.reply(
          "Привет! Теперь бот может отправлять тебе уведомления. Открой Fitness Mini App, чтобы продолжить.",
          {
            reply_markup: keyboard,
          },
        );
      } else {
        await ctx.reply(
          "Привет! Бот активирован. Ссылка на Mini App пока не настроена.",
        );
      }
    });

    this.bot.command("help", async (ctx) => {
      await ctx.reply(
        [
          "Fitness Bot",
          "",
          "/start — привязать Telegram и включить уведомления.",
          "/help — список команд.",
        ].join("\n"),
      );
    });

    this.bot.catch((error) => {
      this.logger.error(
        "Telegram bot update failed.",
        error.error,
      );
    });
  }

  async onApplicationBootstrap() {
    if (!this.bot) return;

    const mode =
      process.env.TELEGRAM_BOT_MODE || "long_polling";

    if (mode === "long_polling") {
      await this.bot.api.deleteWebhook({
        drop_pending_updates: false,
      });

      void this.bot.start().catch((error: unknown) => {
        this.logger.error(
          "Long polling failed.",
          error,
        );
      });

      this.logger.log(
        "Telegram Bot started in long polling mode.",
      );

      return;
    }

    if (mode === "webhook") {
      const url =
        process.env.TELEGRAM_WEBHOOK_URL?.trim();

      const secret =
        process.env.TELEGRAM_WEBHOOK_SECRET?.trim();

      if (!url || !secret) {
        throw new Error(
          "TELEGRAM_WEBHOOK_URL and TELEGRAM_WEBHOOK_SECRET are required in webhook mode.",
        );
      }

      await this.bot.api.setWebhook(
        url,
        {
          secret_token: secret,
        },
      );

      this.logger.log(
        "Telegram Bot webhook configured.",
      );

      return;
    }

    throw new Error(
      `Unsupported TELEGRAM_BOT_MODE: ${mode}`,
    );
  }

  async onApplicationShutdown() {
    if (this.bot?.isRunning()) {
      await this.bot.stop();
    }
  }

  async handleUpdate(update: Update) {
    if (!this.bot) {
      throw new ServiceUnavailableException(
        "Telegram Bot is disabled.",
      );
    }

    await this.bot.handleUpdate(update);
  }

  async sendMessage(
    chatId: string,
    text: string,
  ) {
    if (!this.bot) {
      throw new ServiceUnavailableException(
        "Telegram Bot is disabled.",
      );
    }

    return this.bot.api.sendMessage(
      chatId,
      text,
    );
  }
}