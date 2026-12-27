import {
  BadRequestException,
  ConflictException,
} from "@nestjs/common";

import type {
  ProgramContentDto,
} from "./dto/program.dto.js";

export type ProgramValidationMode =
  | "REQUEST"
  | "MODERATION";

function fail(
  message: string,
  mode: ProgramValidationMode,
): never {
  if (mode === "MODERATION") {
    throw new ConflictException(message);
  }

  throw new BadRequestException(message);
}

export function validateProgramStructure(
  dto: ProgramContentDto,
  mode: ProgramValidationMode = "REQUEST",
): void {
  if (
    !Number.isInteger(dto.durationWeeks) ||
    dto.durationWeeks < 1 ||
    dto.durationWeeks > 52
  ) {
    fail(
      "Program duration must be between 1 and 52 weeks.",
      mode,
    );
  }

  if (dto.weeks.length !== dto.durationWeeks) {
    fail(
      "Program weeks count must match durationWeeks.",
      mode,
    );
  }

  const sortedWeeks = [...dto.weeks].sort(
    (a, b) => a.weekNumber - b.weekNumber,
  );

  for (
    let weekIndex = 0;
    weekIndex < sortedWeeks.length;
    weekIndex++
  ) {
    const week = sortedWeeks[weekIndex];

    const expectedWeekNumber = weekIndex + 1;

    if (week.weekNumber !== expectedWeekNumber) {
      fail(
        `Program week numbers must be sequential. Expected ${expectedWeekNumber}.`,
        mode,
      );
    }

    if (week.days.length !== 7) {
      fail(
        `Week ${week.weekNumber} must contain exactly seven days.`,
        mode,
      );
    }

    const slotNumbers = new Set<number>();

    for (const day of week.days) {
      if (
        !Number.isInteger(day.slotNumber) ||
        day.slotNumber < 1 ||
        day.slotNumber > 7
      ) {
        fail(
          `Week ${week.weekNumber} contains an invalid day slot.`,
          mode,
        );
      }

      if (slotNumbers.has(day.slotNumber)) {
        fail(
          `Week ${week.weekNumber} contains duplicate day slots.`,
          mode,
        );
      }

      slotNumbers.add(day.slotNumber);

      if (!day.title?.trim()) {
        fail(
          `Day ${day.slotNumber} must have a title.`,
          mode,
        );
      }

      const exercises = day.exercises ?? [];

      if (day.isRestDay && exercises.length > 0) {
        fail(
          `Rest day ${day.slotNumber} cannot contain exercises.`,
          mode,
        );
      }

      if (!day.isRestDay && exercises.length === 0) {
        fail(
          `Training day ${day.slotNumber} must contain at least one exercise.`,
          mode,
        );
      }

      const sortOrders = new Set<number>();

      for (const exercise of exercises) {
        if (
          !Number.isInteger(exercise.sortOrder) ||
          exercise.sortOrder < 0
        ) {
          fail(
            "Exercise sortOrder must be a non-negative integer.",
            mode,
          );
        }

        if (sortOrders.has(exercise.sortOrder)) {
          fail(
            `Day ${day.slotNumber} contains duplicate exercise sortOrder values.`,
            mode,
          );
        }

        sortOrders.add(exercise.sortOrder);

        const hasRepsMin = exercise.repsMin != null;
        const hasRepsMax = exercise.repsMax != null;

        if (hasRepsMin !== hasRepsMax) {
          fail(
            "Both repsMin and repsMax must be provided together.",
            mode,
          );
        }

        if (
          hasRepsMin &&
          hasRepsMax &&
          exercise.repsMin! > exercise.repsMax!
        ) {
          fail(
            "repsMin cannot exceed repsMax.",
            mode,
          );
        }

        const hasStrengthTarget =
          exercise.targetSets != null &&
          exercise.targetSets > 0 &&
          hasRepsMin &&
          hasRepsMax;

        const hasTimedTarget =
          exercise.targetDurationSeconds != null &&
          exercise.targetDurationSeconds > 0;

        if (!hasStrengthTarget && !hasTimedTarget) {
          fail(
            "Exercise must have either sets with a repetition range or a target duration.",
            mode,
          );
        }

        if (
          exercise.restSeconds != null &&
          (
            exercise.restSeconds < 0 ||
            exercise.restSeconds > 7200
          )
        ) {
          fail(
            "Exercise restSeconds must be between 0 and 7200.",
            mode,
          );
        }
      }
    }

    const expectedSlots = [1, 2, 3, 4, 5, 6, 7];

    if (
      expectedSlots.some(
        (slot) => !slotNumbers.has(slot),
      )
    ) {
      fail(
        `Week ${week.weekNumber} must have slots 1 through 7.`,
        mode,
      );
    }
  }
}