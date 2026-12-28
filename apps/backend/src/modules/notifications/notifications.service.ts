import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { BotService } from "../bot/bot.service.js";

import { UpdateNotificationPreferenceDto } from "./dto/update-notification-preference.dto.js";

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bot: BotService,
  ) {}

  async getPreferences(userId: string) {
    const rows = await this.prisma.db.orm.public.NotificationPreference
      .where({ userId })
      .all();

    const types = [
      "WORKOUT_REMINDER",
      "CYCLE_REMINDER",
    ] as const;

    return types.map((type) => {
      const existing = rows.find(
        (item) => item.type === type,
      );

      return existing ?? {
        id: null,
        userId,
        type,
        enabled: false,
        leadDays: 0,
        leadMinutes: null,
        localTime: "09:00:00",
      };
    });
  }

  async updatePreference(
    userId: string,
    dto: UpdateNotificationPreferenceDto,
  ) {
    if (
      dto.type === "WORKOUT_REMINDER" &&
      dto.leadDays !== undefined &&
      dto.leadDays !== null &&
      dto.leadDays > 7
    ) {
      throw new BadRequestException(
        "Workout reminder leadDays cannot exceed 7.",
      );
    }

    if (
      dto.enabled &&
      !dto.localTime
    ) {
      throw new BadRequestException(
        "localTime is required when the reminder is enabled.",
      );
    }

    const localTime =
      dto.localTime
        ? `${dto.localTime}:00`
        : null;

    const db = this.prisma.db.orm.public;

    const existing = await db.NotificationPreference
      .where({
        userId,
        type: dto.type,
      })
      .first();

    if (existing) {
      return db.NotificationPreference
        .whereUnique({ id: existing.id })
        .updateFirst({
          enabled: dto.enabled,
          localTime,
          leadDays: dto.leadDays ?? 0,
        });
    }

    return db.NotificationPreference.create({
      userId,
      type: dto.type,
      enabled: dto.enabled,
      localTime,
      leadDays: dto.leadDays ?? 0,
      leadMinutes: null,
    });
  }

  async getHistory(userId: string) {
    const rows = await this.prisma.db.orm.public.NotificationDelivery
      .where({ userId })
      .orderBy((item) => item.scheduledAt.desc())
      .limit(100)
      .all();

    return rows.map((item) => ({
      ...item,
      telegramMessageId:
        item.telegramMessageId?.toString() ?? null,
    }));
  }

  async sendDelivery(deliveryId: string) {
    const db = this.prisma.db.orm.public;

    const delivery = await db.NotificationDelivery
      .whereUnique({ id: deliveryId })
      .first();

    if (!delivery || delivery.status === "SENT") {
      return;
    }

    const user = await db.User
      .whereUnique({ id: delivery.userId })
      .first();

    if (
      !user ||
      user.status !== "ACTIVE" ||
      user.telegramChatId === null
    ) {
      await db.NotificationDelivery
        .whereUnique({ id: deliveryId })
        .updateFirst({
          status: "FAILED",
          failureCode: "BOT_NOT_STARTED",
        });

      return;
    }

    const text =
      delivery.type === "WORKOUT_REMINDER"
        ? "Напоминание: у тебя запланирована тренировка. Открой календарь Fitness Mini App."
        : "Напоминание: согласно твоим записям, приближается ожидаемое начало менструации. Прогноз приблизительный.";

    try {
      const message = await this.bot.sendMessage(
        user.telegramChatId.toString(),
        text,
      );

      await db.NotificationDelivery
        .whereUnique({ id: deliveryId })
        .updateFirst({
          status: "SENT",
          sentAt: new Date(),
          telegramMessageId: BigInt(message.message_id),
          failureCode: null,
        });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "TELEGRAM_SEND_FAILED";

      await db.NotificationDelivery
        .whereUnique({ id: deliveryId })
        .updateFirst({
          status: "FAILED",
          failureCode: message.slice(0, 120),
        });

      throw error;
    }
  }

  async createDelivery(
    userId: string,
    type: "WORKOUT_REMINDER" | "CYCLE_REMINDER",
    idempotencyKey: string,
  ) {
    const db = this.prisma.db.orm.public;

    const existing = await db.NotificationDelivery
      .whereUnique({ idempotencyKey })
      .first();

    if (existing) {
      return existing;
    }

    return db.NotificationDelivery.create({
      userId,
      type,
      scheduledAt: new Date(),
      sentAt: null,
      status: "PENDING",
      telegramMessageId: null,
      idempotencyKey,
      failureCode: null,
    });
  }
}