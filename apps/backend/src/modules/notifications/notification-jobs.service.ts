import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { NotificationsService } from "./notifications.service.js";
import { PgBossService } from "./pg-boss.service.js";

function localParts(
  date: Date,
  timezone: string,
) {
  const formatter = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: timezone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    },
  );

  return Object.fromEntries(
    formatter
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
}

function addLocalDays(
  dateString: string,
  amount: number,
) {
  const date = new Date(
    `${dateString}T12:00:00.000Z`,
  );

  date.setUTCDate(
    date.getUTCDate() + amount,
  );

  return date.toISOString().slice(0, 10);
}

@Injectable()
export class NotificationJobsService
  implements OnApplicationBootstrap
{
  private readonly logger =
    new Logger(NotificationJobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly pgBoss: PgBossService,
  ) {}

  async onApplicationBootstrap() {
    if (process.env.NOTIFICATIONS_WORKER_ENABLED === "false") {
      this.logger.warn(
        "Notification worker is disabled.",
      );

      return;
    }

    const boss = await this.pgBoss.start();

    await boss.createQueue("notifications.scan");
    await boss.createQueue("notifications.send");

    await boss.work(
      "notifications.scan",
      async () => {
        await this.scanAndQueue();
      },
    );

    await boss.work(
      "notifications.send",
      async ([job]) => {
        const deliveryId =
          (job.data as { deliveryId?: string }).deliveryId;

        if (deliveryId) {
          await this.notifications.sendDelivery(
            deliveryId,
          );
        }
      },
    );

    await boss.schedule(
      "notifications.scan",
      "* * * * *",
      {},
    );

    this.logger.log(
      "Notification queues and workers started.",
    );
  }

  private async enqueue(
    userId: string,
    type: "WORKOUT_REMINDER" | "CYCLE_REMINDER",
    key: string,
  ) {
    const delivery =
      await this.notifications.createDelivery(
        userId,
        type,
        key,
      );

    if (delivery.status === "SENT") {
      return;
    }

    await this.pgBoss.instance.send(
      "notifications.send",
      {
        deliveryId: delivery.id,
      },
      {
        retryLimit: 5,
        retryDelay: 30,
        retryBackoff: true,
      },
    );
  }

  async scanAndQueue() {
    const db = this.prisma.db.orm.public;

    const preferences =
      await db.NotificationPreference
        .where({ enabled: true })
        .all();

    const now = new Date();

    for (const preference of preferences) {
      const settings = await db.UserSettings
        .whereUnique({
          userId: preference.userId,
        })
        .first();

      const timezone = settings?.timezone || "UTC";

      const parts = localParts(now, timezone);

      const localTime =
        `${parts.hour}:${parts.minute}:00`;

      const configuredTime =
        preference.localTime
          ? String(preference.localTime).slice(0, 8)
          : null;

      if (configuredTime !== localTime) {
        continue;
      }

      if (preference.type === "WORKOUT_REMINDER") {
        await this.scheduleWorkoutReminder(
          preference.userId,
          preference.leadDays ?? 0,
          timezone,
          parts,
        );
      }

      if (preference.type === "CYCLE_REMINDER") {
        await this.scheduleCycleReminder(
          preference.userId,
          preference.leadDays ?? 1,
          timezone,
          parts,
        );
      }
    }
  }

  private async scheduleWorkoutReminder(
    userId: string,
    leadDays: number,
    timezone: string,
    parts: Record<string, string>,
  ) {
    const db = this.prisma.db.orm.public;

    const assignments = await db.UserProgramAssignment
      .where({
        userId,
        status: "ACTIVE",
      })
      .all();

    const today =
      `${parts.year}-${parts.month}-${parts.day}`;

    for (const assignment of assignments) {
      const workouts = await db.ScheduledWorkout
        .where({
          assignmentId: assignment.id,
          status: "PLANNED",
        })
        .all();

      for (const workout of workouts) {
        const workoutDate =
          String(workout.scheduledDate).slice(0, 10);

        const reminderDate = addLocalDays(
          workoutDate,
          -leadDays,
        );

        if (reminderDate !== today) {
          continue;
        }

        const key =
          `workout:${workout.id}:${reminderDate}:${timezone}`;

        await this.enqueue(
          userId,
          "WORKOUT_REMINDER",
          key,
        );
      }
    }
  }

  private async scheduleCycleReminder(
    userId: string,
    leadDays: number,
    timezone: string,
    parts: Record<string, string>,
  ) {
    const db = this.prisma.db.orm.public;

    const consent = await db.UserConsent
      .where({
        userId,
        consentType: "CYCLE_DATA_PROCESSING",
        revokedAt: null,
      })
      .first();

    if (!consent) return;

    const settings = await db.CycleSettings
      .whereUnique({ userId })
      .first();

    if (
      !settings?.trackingEnabled ||
      !settings.predictionsEnabled
    ) {
      return;
    }

    const periods = await db.MenstrualPeriod
      .where({ userId })
      .orderBy((item) => item.startDate.desc())
      .limit(5)
      .all();

    if (!periods.length) return;

    const latestStart =
      String(periods[0].startDate).slice(0, 10);

    const cycleLength =
      settings.averageCycleLengthDays;

    if (!cycleLength) return;

    const predictedDate = addLocalDays(
      latestStart,
      cycleLength,
    );

    const reminderDate = addLocalDays(
      predictedDate,
      -leadDays,
    );

    const today =
      `${parts.year}-${parts.month}-${parts.day}`;

    if (reminderDate !== today) return;

    const key =
      `cycle:${userId}:${predictedDate}:${leadDays}:${timezone}`;

    await this.enqueue(
      userId,
      "CYCLE_REMINDER",
      key,
    );
  }
}