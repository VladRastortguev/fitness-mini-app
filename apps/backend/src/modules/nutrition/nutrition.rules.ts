import {
  BadRequestException,
} from "@nestjs/common";

import type {
  MacroTargetDto,
} from "./dto/macro-target.dto.js";

export const FORMULA_VERSION =
  "mifflin-st-jeor-v1";

export const ACTIVITY_FACTORS = {
  SEDENTARY: 1.2,
  LIGHTLY_ACTIVE: 1.375,
  MODERATELY_ACTIVE: 1.55,
  VERY_ACTIVE: 1.725,
  EXTRA_ACTIVE: 1.9,
} as const;

export function calculateAge(
  birthDateValue: string | Date,
  at = new Date(),
): number {
  const birthDate = new Date(birthDateValue);

  if (Number.isNaN(birthDate.getTime())) {
    throw new BadRequestException(
      "Invalid birth date.",
    );
  }

  let age =
    at.getUTCFullYear() -
    birthDate.getUTCFullYear();

  const monthDifference =
    at.getUTCMonth() -
    birthDate.getUTCMonth();

  if (
    monthDifference < 0 ||
    (
      monthDifference === 0 &&
      at.getUTCDate() < birthDate.getUTCDate()
    )
  ) {
    age--;
  }

  return age;
}

export function calculateRmr(
  sex: "FEMALE" | "MALE",
  weightKg: number,
  heightCm: number,
  age: number,
): number {
  const sexAdjustment =
    sex === "MALE" ? 5 : -161;

  return (
    10 * weightKg +
    6.25 * heightCm -
    5 * age +
    sexAdjustment
  );
}

export function getGoalAdjustment(
  goalType:
    | "WEIGHT_LOSS"
    | "MUSCLE_GAIN"
    | "MAINTAIN_WEIGHT"
    | "GENERAL_FITNESS"
    | "STRENGTH",
): number {
  switch (goalType) {
    case "WEIGHT_LOSS":
      return -0.1;

    case "MUSCLE_GAIN":
      return 0.05;

    default:
      return 0;
  }
}

export function calculateMacros(
  targetCalories: number,
  dto: MacroTargetDto,
) {
  if (dto.macroTargetMode === "PERCENTAGES") {
    const proteinPercent =
      dto.targetProteinPercent;

    const fatPercent =
      dto.targetFatPercent;

    const carbsPercent =
      dto.targetCarbsPercent;

    if (
      proteinPercent === undefined ||
      fatPercent === undefined ||
      carbsPercent === undefined
    ) {
      throw new BadRequestException(
        "All three macro percentages are required.",
      );
    }

    const total =
      proteinPercent +
      fatPercent +
      carbsPercent;

    if (Math.abs(total - 100) > 0.01) {
      throw new BadRequestException(
        "Macro percentages must add up to 100%.",
      );
    }

    return {
      macroTargetMode: "PERCENTAGES" as const,

      targetProteinPercent: proteinPercent.toFixed(2),
      targetFatPercent: fatPercent.toFixed(2),
      targetCarbsPercent: carbsPercent.toFixed(2),

      targetProteinG:
        (targetCalories * proteinPercent / 100 / 4).toFixed(2),

      targetFatG:
        (targetCalories * fatPercent / 100 / 9).toFixed(2),

      targetCarbsG:
        (targetCalories * carbsPercent / 100 / 4).toFixed(2),
    };
  }

  const protein = dto.targetProteinG;
  const fat = dto.targetFatG;
  const carbs = dto.targetCarbsG;

  if (
    protein === undefined ||
    fat === undefined ||
    carbs === undefined
  ) {
    throw new BadRequestException(
      "All three macro gram values are required.",
    );
  }

  return {
    macroTargetMode: "GRAMS" as const,

    targetProteinG: protein.toFixed(2),
    targetFatG: fat.toFixed(2),
    targetCarbsG: carbs.toFixed(2),

    targetProteinPercent: null,
    targetFatPercent: null,
    targetCarbsPercent: null,
  };
}

export function calculateNutrition(
  rmr: number,
  activityFactor: number,
  goalType:
    | "WEIGHT_LOSS"
    | "MUSCLE_GAIN"
    | "MAINTAIN_WEIGHT"
    | "GENERAL_FITNESS"
    | "STRENGTH",
) {
  const tdee = rmr * activityFactor;

  const adjustment =
    getGoalAdjustment(goalType);

  return {
    bmrKcal: rmr,
    tdeeKcal: tdee,
    targetCalories: tdee * (1 + adjustment),
    goalAdjustmentPercent: adjustment * 100,
  };
}

export function calculateNutrients(
  caloriesPer100: number,
  proteinPer100: number,
  fatPer100: number,
  carbsPer100: number,
  baseQuantity: number,
) {
  const multiplier = baseQuantity / 100;

  return {
    caloriesKcal:
      (caloriesPer100 * multiplier).toFixed(2),

    proteinG:
      (proteinPer100 * multiplier).toFixed(2),

    fatG:
      (fatPer100 * multiplier).toFixed(2),

    carbsG:
      (carbsPer100 * multiplier).toFixed(2),
  };
}