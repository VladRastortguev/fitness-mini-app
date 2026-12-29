import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { SetManualTargetDto } from "./dto/set-manual-target.dto.js";
import { ConfirmCalculationDto } from "./dto/confirm-calculation.dto.js";
import { CreateDiaryEntryDto } from "./dto/create-diary-entry.dto.js";
import { UpdateDiaryEntryDto } from "./dto/update-diary-entry.dto.js";

import {
  ACTIVITY_FACTORS,
  calculateAge,
  calculateMacros,
  calculateNutrients,
  calculateNutrition,
  calculateRmr,
  FORMULA_VERSION,
} from "./nutrition.rules.js";

/**
 * Типы, необходимые для сохранения NutritionTarget.
 *
 * Эти обязательные поля соответствуют контракту ORM:
 * calculationMethod, formulaVersion, goalType,
 * targetCalories, weightKgAtCalculation.
 */
type NutritionTargetWriteData = {
  calculationMethod: "MIFFLIN_ST_JEOR" | "MANUAL";

  formulaVersion: string;

  goalType:
    | "WEIGHT_LOSS"
    | "MUSCLE_GAIN"
    | "MAINTAIN_WEIGHT"
    | "GENERAL_FITNESS"
    | "STRENGTH";

  targetCalories: string;

  weightKgAtCalculation: string;
};

function toNumber(value: unknown): number {
  const result = Number(value);

  if (!Number.isFinite(result)) {
    throw new BadRequestException(
      "Invalid numeric value.",
    );
  }

  return result;
}

function localDateParts(
  date: Date,
  timezone: string,
) {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  ).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function localMidnightToUtc(
  dateString: string,
  timezone: string,
): Date {
  const [year, month, day] =
    dateString.split("-").map(Number);

  if (
    !year ||
    !month ||
    !day ||
    new Date(Date.UTC(year, month - 1, day))
      .toISOString()
      .slice(0, 10) !== dateString
  ) {
    throw new BadRequestException(
      "Invalid calendar date.",
    );
  }

  let result = Date.UTC(
    year,
    month - 1,
    day,
    0,
    0,
    0,
  );

  for (let index = 0; index < 3; index++) {
    const current = localDateParts(
      new Date(result),
      timezone,
    );

    const formatted = new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone: timezone,
        hourCycle: "h23",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      },
    ).formatToParts(new Date(result));

    const time = Object.fromEntries(
      formatted.map((part) => [part.type, part.value]),
    );

    const representedAsUtc = Date.UTC(
      current.year,
      current.month - 1,
      current.day,
      Number(time.hour),
      Number(time.minute),
      Number(time.second),
    );

    const desiredAsUtc = Date.UTC(
      year,
      month - 1,
      day,
      0,
      0,
      0,
    );

    result += desiredAsUtc - representedAsUtc;
  }

  return new Date(result);
}

@Injectable()
export class NutritionService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getCurrentTarget(userId: string) {
    const target = await this.prisma.db.orm.public.NutritionTarget
      .where({
        userId,
        effectiveTo: null,
      })
      .first();

    if (!target) {
      return null;
    }

    return this.serializeTarget(target);
  }

  private serializeTarget(target: any) {
    return {
      ...target,

      weightKgAtCalculation:
        target.weightKgAtCalculation == null
          ? null
          : String(target.weightKgAtCalculation),

      heightCmAtCalculation:
        target.heightCmAtCalculation == null
          ? null
          : String(target.heightCmAtCalculation),

      activityFactor:
        target.activityFactor == null
          ? null
          : String(target.activityFactor),

      bmrKcal:
        target.bmrKcal == null
          ? null
          : String(target.bmrKcal),

      tdeeKcal:
        target.tdeeKcal == null
          ? null
          : String(target.tdeeKcal),

      targetCalories: String(target.targetCalories),

      targetProteinG:
        target.targetProteinG == null
          ? null
          : String(target.targetProteinG),

      targetFatG:
        target.targetFatG == null
          ? null
          : String(target.targetFatG),

      targetCarbsG:
        target.targetCarbsG == null
          ? null
          : String(target.targetCarbsG),
    };
  }

  private async buildCalculation(
    userId: string,
    goalType: ConfirmCalculationDto["goalType"],
  ) {
    const db = this.prisma.db.orm.public;

    const [profile, activeGoal, latestWeight] =
      await Promise.all([
        db.UserProfile
          .whereUnique({ userId })
          .first(),

        db.UserGoal
          .where({
            userId,
            status: "ACTIVE",
          })
          .first(),

        db.BodyMeasurement
          .where({
            userId,
            measurementType: "WEIGHT",
          })
          .orderBy((item) => item.measuredAt.desc())
          .first(),
      ]);

    if (!profile?.birthDate) {
      throw new BadRequestException(
        "PROFILE_INCOMPLETE: birthDate",
      );
    }

    if (!profile.calculationSex) {
      throw new BadRequestException(
        "PROFILE_INCOMPLETE: calculationSex",
      );
    }

    if (!profile.heightCm) {
      throw new BadRequestException(
        "PROFILE_INCOMPLETE: heightCm",
      );
    }

    if (!profile.activityLevel) {
      throw new BadRequestException(
        "PROFILE_INCOMPLETE: activityLevel",
      );
    }

    if (!latestWeight) {
      throw new BadRequestException(
        "PROFILE_INCOMPLETE: weight",
      );
    }

    const age = calculateAge(profile.birthDate);

    if (age < 19 || age > 78) {
      throw new BadRequestException(
        "Automatic calculation is unavailable for this age range. Use a manual target.",
      );
    }

    const weightKg = toNumber(latestWeight.value);
    const heightCm = toNumber(profile.heightCm);

    const activityFactor =
      ACTIVITY_FACTORS[profile.activityLevel];

    const rmr = calculateRmr(
      profile.calculationSex,
      weightKg,
      heightCm,
      age,
    );

    const goal =
      goalType ??
      activeGoal?.goalType ??
      "GENERAL_FITNESS";

    const result = calculateNutrition(
      rmr,
      activityFactor,
      goal,
    );

    if (
      result.targetCalories < 1200 ||
      result.targetCalories > 6000
    ) {
      throw new BadRequestException(
        "Calculated target is outside the configured safe product range. Use a manual target and consult a qualified professional.",
      );
    }

    return {
      goalType: goal,
      weightKg,
      heightCm,
      age,
      calculationSex: profile.calculationSex,
      activityLevel: profile.activityLevel,
      activityFactor,
      ...result,
    };
  }

  async calculatePreview(
    userId: string,
    goalType: ConfirmCalculationDto["goalType"],
  ) {
    return this.buildCalculation(
      userId,
      goalType,
    );
  }

  /**
   * Сохраняет новую цель питания.
   *
   * T сохраняет точные типы переданного объекта.
   * Благодаря этому ORM получает конкретные типы полей,
   * а не unknown из Record<string, unknown>.
   */
  private async saveTarget<
    T extends NutritionTargetWriteData,
  >(
    userId: string,
    data: T,
  ) {
    return this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.NutritionTarget
        .where({
          userId,
          effectiveTo: null,
        })
        .updateAll({
          effectiveTo: new Date(),
        });

      const target = await tx.orm.public.NutritionTarget.create({
        userId,
        ...data,
        effectiveFrom: new Date(),
        effectiveTo: null,
      });

      return this.serializeTarget(target);
    });
  }

  async confirmCalculation(
    userId: string,
    dto: ConfirmCalculationDto,
  ) {
    const calculated = await this.buildCalculation(
      userId,
      dto.goalType,
    );

    const macros = calculateMacros(
      calculated.targetCalories,
      dto.macros,
    );

    return this.saveTarget(userId, {
      calculationMethod: "MIFFLIN_ST_JEOR",
      formulaVersion: FORMULA_VERSION,
      goalType: calculated.goalType,

      weightKgAtCalculation:
        calculated.weightKg.toFixed(2),

      heightCmAtCalculation:
        calculated.heightCm.toFixed(2),

      ageAtCalculation: calculated.age,
      calculationSex: calculated.calculationSex,
      activityLevel: calculated.activityLevel,

      activityFactor:
        calculated.activityFactor.toFixed(2),

      bmrKcal: calculated.bmrKcal.toFixed(2),

      tdeeKcal: calculated.tdeeKcal.toFixed(2),

      targetCalories:
        calculated.targetCalories.toFixed(2),

      ...macros,
    });
  }

  async setManualTarget(
    userId: string,
    dto: SetManualTargetDto,
  ) {
    const latestWeight =
      await this.prisma.db.orm.public.BodyMeasurement
        .where({
          userId,
          measurementType: "WEIGHT",
        })
        .orderBy((item) => item.measuredAt.desc())
        .first();

    if (!latestWeight) {
      throw new BadRequestException(
        "A weight measurement is required to save a manual nutrition target. Add your weight in body measurements first.",
      );
    }

    const macros = calculateMacros(
      dto.targetCalories,
      dto.macros,
    );

    return this.saveTarget(userId, {
      calculationMethod: "MANUAL",
      formulaVersion: "manual-v1",
      goalType: dto.goalType,

      weightKgAtCalculation:
        toNumber(latestWeight.value).toFixed(2),

      heightCmAtCalculation: null,
      ageAtCalculation: null,
      calculationSex: null,
      activityLevel: null,
      activityFactor: null,
      bmrKcal: null,
      tdeeKcal: null,

      targetCalories:
        dto.targetCalories.toFixed(2),

      ...macros,
    });
  }

  async getDiary(
    userId: string,
    date: string,
  ) {
    const settings = await this.prisma.db.orm.public.UserSettings
      .whereUnique({ userId })
      .first();

    const timezone = settings?.timezone || "UTC";

    const from = localMidnightToUtc(
      date,
      timezone,
    );

    const nextDate = new Date(
      `${date}T12:00:00.000Z`,
    );

    nextDate.setUTCDate(
      nextDate.getUTCDate() + 1,
    );

    const nextDateString =
      nextDate.toISOString().slice(0, 10);

    const to = localMidnightToUtc(
      nextDateString,
      timezone,
    );

    const [entries, target] = await Promise.all([
      this.prisma.db.orm.public.FoodDiaryEntry
        .where({ userId })
        .all(),

      this.getCurrentTarget(userId),
    ]);

    const dayEntries = entries
      .filter((entry) => {
        const time = entry.eatenAt.getTime();

        return (
          time >= from.getTime() &&
          time < to.getTime()
        );
      })
      .sort(
        (a, b) =>
          a.eatenAt.getTime() -
          b.eatenAt.getTime(),
      );

    const totals = dayEntries.reduce(
      (sum, entry) => ({
        calories:
          sum.calories + Number(entry.caloriesKcal),

        protein:
          sum.protein + Number(entry.proteinG),

        fat:
          sum.fat + Number(entry.fatG),

        carbs:
          sum.carbs + Number(entry.carbsG),
      }),
      {
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
      },
    );

    return {
      date,
      timezone,
      target,

      totals: {
        calories: Number(totals.calories.toFixed(2)),
        protein: Number(totals.protein.toFixed(2)),
        fat: Number(totals.fat.toFixed(2)),
        carbs: Number(totals.carbs.toFixed(2)),
      },

      remainingCalories:
        target
          ? Number(
              (
                Number(target.targetCalories) -
                totals.calories
              ).toFixed(2),
            )
          : null,

      entries: dayEntries.map((entry) => ({
        ...entry,

        quantityValue: String(entry.quantityValue),

        baseQuantitySnapshot:
          String(entry.baseQuantitySnapshot),

        caloriesKcal: String(entry.caloriesKcal),
        proteinG: String(entry.proteinG),
        fatG: String(entry.fatG),
        carbsG: String(entry.carbsG),
      })),
    };
  }

  async addDiaryEntry(
    userId: string,
    dto: CreateDiaryEntryDto,
  ) {
    const db = this.prisma.db.orm.public;

    const product = await db.FoodProduct
      .whereUnique({ id: dto.foodProductId })
      .first();

    if (!product) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    const isGlobalAvailable =
      product.ownerUserId === null &&
      product.publicationStatus === "PUBLISHED";

    const isOwner =
      product.ownerUserId === userId;

    if (
      (!isGlobalAvailable && !isOwner) ||
      product.publicationStatus === "ARCHIVED"
    ) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    let baseQuantity = dto.quantity;

    let servingName: string | null = null;
    let servingId: string | null = null;

    if (dto.quantityUnit === "PORTION") {
      if (!dto.servingId) {
        throw new BadRequestException(
          "A serving must be selected for PORTION.",
        );
      }

      const serving = await db.FoodProductServing
        .where({
          id: dto.servingId,
          productId: product.id,
          isActive: true,
        })
        .first();

      if (!serving) {
        throw new BadRequestException(
          "Serving does not belong to this product.",
        );
      }

      baseQuantity =
        Number(serving.quantityInBaseUnit) *
        dto.quantity;

      servingName = serving.name;
      servingId = serving.id;
    } else {
      const expectedUnit =
        product.nutritionBasis === "GRAM"
          ? "GRAM"
          : "MILLILITER";

      if (dto.quantityUnit !== expectedUnit) {
        throw new BadRequestException(
          "Quantity unit does not match the product nutrition basis.",
        );
      }
    }

    const nutrients = calculateNutrients(
      Number(product.caloriesPer100),
      Number(product.proteinPer100),
      Number(product.fatPer100),
      Number(product.carbsPer100),
      baseQuantity,
    );

    return db.FoodDiaryEntry.create({
      userId,
      foodProductId: product.id,
      servingId,
      productNameSnapshot: product.name,
      mealType: dto.mealType,

      quantityValue:
        dto.quantity.toFixed(2),

      quantityUnit: dto.quantityUnit,

      baseQuantitySnapshot:
        baseQuantity.toFixed(2),

      baseUnitSnapshot:
        product.nutritionBasis,

      servingNameSnapshot: servingName,

      ...nutrients,

      eatenAt: dto.eatenAt
        ? new Date(dto.eatenAt)
        : new Date(),
    });
  }

  async updateDiaryEntry(
    userId: string,
    entryId: string,
    dto: UpdateDiaryEntryDto,
  ) {
    const db = this.prisma.db.orm.public;

    const existing = await db.FoodDiaryEntry
      .where({
        id: entryId,
        userId,
      })
      .first();

    if (!existing) {
      throw new NotFoundException(
        "Diary entry not found.",
      );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        "At least one field must be provided.",
      );
    }

    let nutrientPatch = {};

    if (dto.quantity !== undefined) {
      const oldBase =
        Number(existing.baseQuantitySnapshot);

      const newBase =
        oldBase *
        dto.quantity /
        Number(existing.quantityValue);

      const ratio = newBase / oldBase;

      nutrientPatch = {
        baseQuantitySnapshot:
          newBase.toFixed(2),

        caloriesKcal:
          (
            Number(existing.caloriesKcal) *
            ratio
          ).toFixed(2),

        proteinG:
          (
            Number(existing.proteinG) *
            ratio
          ).toFixed(2),

        fatG:
          (
            Number(existing.fatG) *
            ratio
          ).toFixed(2),

        carbsG:
          (
            Number(existing.carbsG) *
            ratio
          ).toFixed(2),

        quantityValue:
          dto.quantity.toFixed(2),
      };
    }

    const updated = await db.FoodDiaryEntry
      .whereUnique({ id: entryId })
      .updateFirst({
        ...(dto.mealType !== undefined
          ? { mealType: dto.mealType }
          : {}),

        ...(dto.eatenAt !== undefined
          ? { eatenAt: new Date(dto.eatenAt) }
          : {}),

        ...nutrientPatch,
      });

    if (!updated) {
      throw new NotFoundException(
        "Diary entry not found.",
      );
    }

    return updated;
  }

  async deleteDiaryEntry(
    userId: string,
    entryId: string,
  ) {
    const existing =
      await this.prisma.db.orm.public.FoodDiaryEntry
        .where({
          id: entryId,
          userId,
        })
        .first();

    if (!existing) {
      throw new NotFoundException(
        "Diary entry not found.",
      );
    }

    await this.prisma.db.orm.public.FoodDiaryEntry
      .where({
        id: entryId,
        userId,
      })
      .deleteAll();

    return {
      success: true,
      entryId,
    };
  }

  async getSummary(
    userId: string,
    fromDate: string,
    toDate: string,
  ) {
    if (fromDate > toDate) {
      throw new BadRequestException(
        "Invalid date range.",
      );
    }

    const settings = await this.prisma.db.orm.public.UserSettings
      .whereUnique({ userId })
      .first();

    const timezone = settings?.timezone || "UTC";

    const from = localMidnightToUtc(
      fromDate,
      timezone,
    );

    const next = new Date(
      `${toDate}T12:00:00.000Z`,
    );

    next.setUTCDate(
      next.getUTCDate() + 1,
    );

    const to = localMidnightToUtc(
      next.toISOString().slice(0, 10),
      timezone,
    );

    const entries = await this.prisma.db.orm.public.FoodDiaryEntry
      .where({ userId })
      .all();

    const selected = entries.filter(
      (entry) =>
        entry.eatenAt >= from &&
        entry.eatenAt < to,
    );

    const days = new Map<string, {
      calories: number;
      protein: number;
      fat: number;
      carbs: number;
    }>();

    for (const entry of selected) {
      const key = new Intl.DateTimeFormat(
        "en-CA",
        {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        },
      ).format(entry.eatenAt);

      const value = days.get(key) ?? {
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
      };

      value.calories += Number(entry.caloriesKcal);
      value.protein += Number(entry.proteinG);
      value.fat += Number(entry.fatG);
      value.carbs += Number(entry.carbsG);

      days.set(key, value);
    }

    return {
      from: fromDate,
      to: toDate,

      days: [...days.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, value]) => ({
          date,
          calories: Number(value.calories.toFixed(2)),
          protein: Number(value.protein.toFixed(2)),
          fat: Number(value.fat.toFixed(2)),
          carbs: Number(value.carbs.toFixed(2)),
        })),
    };
  }
}