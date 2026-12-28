import {
  BadRequestException,
  Injectable,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { AnalyticsRangeDto } from "./dto/analytics-range.dto.js";

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private async getRange(
    userId: string,
    range: AnalyticsRangeDto,
  ) {
    if (range.from > range.to) {
      throw new BadRequestException(
        "Invalid analytics date range.",
      );
    }

    const settings = await this.prisma.db.orm.public.UserSettings
      .whereUnique({ userId })
      .first();

    const timezone = settings?.timezone || "UTC";

    const from = new Date(
      `${range.from}T00:00:00.000Z`,
    );

    const to = new Date(
      `${range.to}T23:59:59.999Z`,
    );

    return {
      from,
      to,
      timezone,
    };
  }

  async getTraining(
    userId: string,
    range: AnalyticsRangeDto,
  ) {
    const { from, to } =
      await this.getRange(userId, range);

    const sessions = await this.prisma.db.orm.public.WorkoutSession
      .where({
        userId,
        status: "COMPLETED",
      })
      .all();

    const selected = sessions.filter(
      (session) =>
        session.startedAt >= from &&
        session.startedAt <= to,
    );

    let totalExercises = 0;
    let totalSets = 0;
    let totalVolumeKg = 0;
    let maxWeightKg = 0;

    const sessionsData = [];

    for (const session of selected) {
      const exercises =
        await this.prisma.db.orm.public.WorkoutSessionExercise
          .where({
            workoutSessionId: session.id,
          })
          .all();

      let sessionVolume = 0;
      let sessionSets = 0;

      for (const exercise of exercises) {
        const sets =
          await this.prisma.db.orm.public.WorkoutSet
            .where({
              sessionExerciseId: exercise.id,
              isCompleted: true,
            })
            .all();

        for (const set of sets) {
          sessionSets++;

          const weight = Number(set.weightKg ?? 0);
          const reps = Number(set.completedReps ?? 0);

          sessionVolume += weight * reps;

          if (weight > maxWeightKg) {
            maxWeightKg = weight;
          }
        }
      }

      totalExercises += exercises.length;
      totalSets += sessionSets;
      totalVolumeKg += sessionVolume;

      sessionsData.push({
        sessionId: session.id,
        startedAt: session.startedAt,
        completedAt: session.completedAt,
        exerciseCount: exercises.length,
        setCount: sessionSets,
        volumeKg: Number(sessionVolume.toFixed(2)),
      });
    }

    return {
      totalSessions: selected.length,
      totalExercises,
      totalSets,
      totalVolumeKg: Number(totalVolumeKg.toFixed(2)),
      maxWeightKg,
      sessions: sessionsData,
    };
  }

  async getBody(
    userId: string,
    range: AnalyticsRangeDto,
  ) {
    const { from, to } =
      await this.getRange(userId, range);

    const rows = await this.prisma.db.orm.public.BodyMeasurement
      .where({ userId })
      .all();

    const selected = rows
      .filter(
        (item) =>
          item.measuredAt >= from &&
          item.measuredAt <= to,
      )
      .sort(
        (a, b) =>
          a.measuredAt.getTime() -
          b.measuredAt.getTime(),
      );

    const grouped = new Map<string, Array<{
      id: string;
      value: string;
      unit: string;
      measuredAt: Date;
    }>>();

    for (const item of selected) {
      const key = item.measurementType;

      const values = grouped.get(key) ?? [];

      values.push({
        id: item.id,
        value: String(item.value),
        unit: item.unit,
        measuredAt: item.measuredAt,
      });

      grouped.set(key, values);
    }

    return {
      series: Object.fromEntries(grouped),
      totalMeasurements: selected.length,
    };
  }

  async getNutrition(
    userId: string,
    range: AnalyticsRangeDto,
  ) {
    const { from, to } =
      await this.getRange(userId, range);

    const entries = await this.prisma.db.orm.public.FoodDiaryEntry
      .where({ userId })
      .all();

    const selected = entries.filter(
      (entry) =>
        entry.eatenAt >= from &&
        entry.eatenAt <= to,
    );

    const totals = selected.reduce(
      (result, item) => ({
        calories: result.calories + Number(item.caloriesKcal),
        protein: result.protein + Number(item.proteinG),
        fat: result.fat + Number(item.fatG),
        carbs: result.carbs + Number(item.carbsG),
      }),
      {
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
      },
    );

    const days = new Set(
      selected.map(
        (item) =>
          item.eatenAt.toISOString().slice(0, 10),
      ),
    );

    const dayCount = days.size || 0;

    return {
      recordedDays: dayCount,
      totalEntries: selected.length,
      totals: {
        calories: Number(totals.calories.toFixed(2)),
        protein: Number(totals.protein.toFixed(2)),
        fat: Number(totals.fat.toFixed(2)),
        carbs: Number(totals.carbs.toFixed(2)),
      },
      averages: dayCount
        ? {
            calories: Number((totals.calories / dayCount).toFixed(2)),
            protein: Number((totals.protein / dayCount).toFixed(2)),
            fat: Number((totals.fat / dayCount).toFixed(2)),
            carbs: Number((totals.carbs / dayCount).toFixed(2)),
          }
        : null,
    };
  }

  async getOverview(
    userId: string,
    range: AnalyticsRangeDto,
  ) {
    const [training, body, nutrition] =
      await Promise.all([
        this.getTraining(userId, range),
        this.getBody(userId, range),
        this.getNutrition(userId, range),
      ]);

    return {
      period: range,
      training: {
        totalSessions: training.totalSessions,
        totalSets: training.totalSets,
        totalVolumeKg: training.totalVolumeKg,
      },
      body: {
        totalMeasurements: body.totalMeasurements,
      },
      nutrition: {
        recordedDays: nutrition.recordedDays,
        averages: nutrition.averages,
      },
    };
  }
}