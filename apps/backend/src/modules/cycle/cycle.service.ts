import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { UpdateCycleSettingsDto } from "./dto/update-cycle-settings.dto.js";
import { CreateMenstrualPeriodDto } from "./dto/create-menstrual-period.dto.js";
import { UpdateMenstrualPeriodDto } from "./dto/update-menstrual-period.dto.js";

import {
  addDays,
  inferCycleLength,
  validatePeriodDates,
} from "./cycle.rules.js";

const CYCLE_POLICY_VERSION =
  process.env.CYCLE_POLICY_VERSION || "1.0";

@Injectable()
export class CycleService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private async hasConsent(userId: string) {
    const consent = await this.prisma.db.orm.public.UserConsent
      .where({
        userId,
        consentType: "CYCLE_DATA_PROCESSING",
        revokedAt: null,
      })
      .first();

    return Boolean(consent);
  }

  private async assertConsent(userId: string) {
    if (!(await this.hasConsent(userId))) {
      throw new ForbiddenException(
        "Active consent for cycle data processing is required.",
      );
    }
  }

  async grantConsent(userId: string) {
    const db = this.prisma.db.orm.public;

    const existing = await db.UserConsent
      .where({
        userId,
        consentType: "CYCLE_DATA_PROCESSING",
        policyVersion: CYCLE_POLICY_VERSION,
      })
      .first();

    if (existing) {
      await db.UserConsent
        .whereUnique({ id: existing.id })
        .updateFirst({
          grantedAt: new Date(),
          revokedAt: null,
        });
    } else {
      await db.UserConsent.create({
        userId,
        consentType: "CYCLE_DATA_PROCESSING",
        policyVersion: CYCLE_POLICY_VERSION,
        grantedAt: new Date(),
        revokedAt: null,
      });
    }

    return {
      consentGranted: true,
      policyVersion: CYCLE_POLICY_VERSION,
    };
  }

  async revokeConsent(userId: string) {
    await this.prisma.db.orm.public.UserConsent
      .where({
        userId,
        consentType: "CYCLE_DATA_PROCESSING",
        revokedAt: null,
      })
      .updateAll({
        revokedAt: new Date(),
      });

    return {
      consentGranted: false,
    };
  }

  async getSettings(userId: string) {
    const consentGranted =
      await this.hasConsent(userId);

    if (!consentGranted) {
      return {
        consentGranted: false,
        policyVersion: CYCLE_POLICY_VERSION,
        settings: null,
      };
    }

    const settings = await this.prisma.db.orm.public.CycleSettings
      .whereUnique({ userId })
      .first();

    return {
      consentGranted: true,
      policyVersion: CYCLE_POLICY_VERSION,
      settings,
    };
  }

  async updateSettings(
    userId: string,
    dto: UpdateCycleSettingsDto,
  ) {
    await this.assertConsent(userId);

    const db = this.prisma.db.orm.public;

    const existing = await db.CycleSettings
      .whereUnique({ userId })
      .first();

    if (!existing) {
      return db.CycleSettings.create({
        userId,
        averageCycleLengthDays:
          dto.averageCycleLengthDays ?? 28,
        averagePeriodLengthDays:
          dto.averagePeriodLengthDays ?? 5,
        predictionsEnabled:
          dto.predictionsEnabled ?? true,
        trackingEnabled:
          dto.trackingEnabled ?? true,
      });
    }

    const updated = await db.CycleSettings
      .whereUnique({ userId })
      .updateFirst({
        ...(dto.averageCycleLengthDays !== undefined
          ? {
              averageCycleLengthDays:
                dto.averageCycleLengthDays,
            }
          : {}),
        ...(dto.averagePeriodLengthDays !== undefined
          ? {
              averagePeriodLengthDays:
                dto.averagePeriodLengthDays,
            }
          : {}),
        ...(dto.predictionsEnabled !== undefined
          ? {
              predictionsEnabled:
                dto.predictionsEnabled,
            }
          : {}),
        ...(dto.trackingEnabled !== undefined
          ? {
              trackingEnabled:
                dto.trackingEnabled,
            }
          : {}),
      });

    return updated;
  }

  async listPeriods(userId: string) {
    await this.assertConsent(userId);

    return this.prisma.db.orm.public.MenstrualPeriod
      .where({ userId })
      .orderBy((item) => item.startDate.desc())
      .all();
  }

  async createPeriod(
    userId: string,
    dto: CreateMenstrualPeriodDto,
  ) {
    await this.assertConsent(userId);

    validatePeriodDates(
      dto.startDate,
      dto.endDate,
    );

    const db = this.prisma.db.orm.public;

    const existing = await db.MenstrualPeriod
      .where({ userId })
      .all();

    for (const item of existing) {
      const existingStart = String(item.startDate).slice(0, 10);
      const existingEnd = item.endDate
        ? String(item.endDate).slice(0, 10)
        : null;

      const newEnd = dto.endDate ?? dto.startDate;

      if (
        dto.startDate <= (existingEnd ?? existingStart) &&
        newEnd >= existingStart
      ) {
        throw new BadRequestException(
          "Menstrual periods cannot overlap.",
        );
      }

      if (
        existingEnd === null &&
        dto.startDate > existingStart
      ) {
        throw new BadRequestException(
          "Close the previous period before adding a new one.",
        );
      }
    }

    return db.MenstrualPeriod.create({
      userId,
      startDate: dto.startDate,
      endDate: dto.endDate ?? null,
    });
  }

  async updatePeriod(
    userId: string,
    periodId: string,
    dto: UpdateMenstrualPeriodDto,
  ) {
    await this.assertConsent(userId);

    const db = this.prisma.db.orm.public;

    const current = await db.MenstrualPeriod
      .where({
        id: periodId,
        userId,
      })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Menstrual period not found.",
      );
    }

    const startDate =
      dto.startDate ??
      String(current.startDate).slice(0, 10);

    const endDate =
      dto.endDate !== undefined
        ? dto.endDate
        : current.endDate
          ? String(current.endDate).slice(0, 10)
          : null;

    validatePeriodDates(startDate, endDate);

    const others = await db.MenstrualPeriod
      .where({ userId })
      .all();

    for (const item of others) {
      if (item.id === periodId) continue;

      const otherStart =
        String(item.startDate).slice(0, 10);

      const otherEnd = item.endDate
        ? String(item.endDate).slice(0, 10)
        : otherStart;

      if (
        startDate <= otherEnd &&
        (endDate ?? startDate) >= otherStart
      ) {
        throw new BadRequestException(
          "Menstrual periods cannot overlap.",
        );
      }
    }

    return db.MenstrualPeriod
      .whereUnique({ id: periodId })
      .updateFirst({
        startDate,
        endDate,
      });
  }

  async deletePeriod(
    userId: string,
    periodId: string,
  ) {
    await this.assertConsent(userId);

    const existing = await this.prisma.db.orm.public.MenstrualPeriod
      .where({
        id: periodId,
        userId,
      })
      .first();

    if (!existing) {
      throw new NotFoundException(
        "Menstrual period not found.",
      );
    }

    await this.prisma.db.orm.public.MenstrualPeriod
      .where({
        id: periodId,
        userId,
      })
      .deleteAll();

    return {
      success: true,
      periodId,
    };
  }

  async getCalendar(
    userId: string,
    from: string,
    to: string,
  ) {
    await this.assertConsent(userId);

    if (from > to) {
      throw new BadRequestException(
        "Invalid calendar range.",
      );
    }

    const db = this.prisma.db.orm.public;

    const [settings, periods] = await Promise.all([
      db.CycleSettings
        .whereUnique({ userId })
        .first(),

      db.MenstrualPeriod
        .where({ userId })
        .orderBy((item) => item.startDate.asc())
        .all(),
    ]);

    const recorded = periods
      .filter((item) => {
        const start = String(item.startDate).slice(0, 10);
        const end = item.endDate
          ? String(item.endDate).slice(0, 10)
          : start;

        return start <= to && end >= from;
      })
      .map((item) => ({
        id: item.id,
        startDate: String(item.startDate).slice(0, 10),
        endDate: item.endDate
          ? String(item.endDate).slice(0, 10)
          : null,
        kind: "RECORDED" as const,
      }));

    if (
      !settings?.trackingEnabled ||
      !settings.predictionsEnabled ||
      periods.length === 0
    ) {
      return {
        recorded,
        predicted: [],
        predictionNotice:
          "Прогнозирование отключено или недостаточно данных.",
      };
    }

    const dates = periods.map(
      (item) =>
        String(item.startDate).slice(0, 10),
    );

    const cycleLength =
      settings.averageCycleLengthDays ??
      inferCycleLength(dates);

    const periodLength =
      settings.averagePeriodLengthDays;

    if (!cycleLength || !periodLength) {
      return {
        recorded,
        predicted: [],
        predictionNotice:
          "Для прогноза укажи среднюю продолжительность цикла и менструации.",
      };
    }

    const lastStart = dates[dates.length - 1];

    const predicted = [];

    for (let cycle = 1; cycle <= 3; cycle++) {
      const startDate = addDays(
        lastStart,
        cycleLength * cycle,
      );

      const endDate = addDays(
        startDate,
        periodLength - 1,
      );

      if (startDate <= to && endDate >= from) {
        predicted.push({
          startDate,
          endDate,
          kind: "PREDICTED" as const,
          reliability: "APPROXIMATE" as const,
        });
      }
    }

    return {
      recorded,
      predicted,
      predictionNotice:
        "Прогноз приблизительный, не является медицинской рекомендацией или способом контрацепции.",
    };
  }
}