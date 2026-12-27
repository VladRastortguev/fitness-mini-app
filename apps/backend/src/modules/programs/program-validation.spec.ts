import {
  BadRequestException,
} from "@nestjs/common";

import {
  validateProgramStructure,
} from "./program-validation.js";

import type {
  ProgramContentDto,
} from "./dto/program.dto.js";

const EXERCISE_ID =
  "550e8400-e29b-41d4-a716-446655440000";

function createValidProgram(): ProgramContentDto {
  return {
    name: "Тестовая программа",
    description: "Тест",
    goalType: "GENERAL_FITNESS",
    difficulty: "BEGINNER",
    durationWeeks: 1,
    coverMediaId: null,

    weeks: [
      {
        weekNumber: 1,

        days: Array.from(
          { length: 7 },
          (_, index) => {
            const slotNumber = index + 1;

            if (slotNumber === 1) {
              return {
                slotNumber,
                title: "Тренировка A",
                isRestDay: false,
                notes: null,

                exercises: [
                  {
                    exerciseId: EXERCISE_ID,
                    sortOrder: 0,
                    targetSets: 3,
                    repsMin: 8,
                    repsMax: 12,
                    targetDurationSeconds: null,
                    restSeconds: 90,
                    notes: null,
                  },
                ],
              };
            }

            return {
              slotNumber,
              title: `День ${slotNumber}`,
              isRestDay: true,
              notes: null,
              exercises: [],
            };
          },
        ),
      },
    ],
  };
}

describe("Program validation", () => {
  it("accepts a valid program", () => {
    const program = createValidProgram();

    expect(() =>
      validateProgramStructure(program),
    ).not.toThrow();
  });

  it("rejects a week with six slots", () => {
    const program = createValidProgram();

    program.weeks[0].days.pop();

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });

  it("rejects a week with eight slots", () => {
    const program = createValidProgram();

    program.weeks[0].days.push({
      slotNumber: 7,
      title: "Дополнительный день",
      isRestDay: true,
      exercises: [],
    });

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });

  it("rejects exercises on a rest day", () => {
    const program = createValidProgram();

    program.weeks[0].days[0].isRestDay = true;

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });

  it("rejects an empty training day", () => {
    const program = createValidProgram();

    program.weeks[0].days[0].exercises = [];

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });

  it("rejects an invalid repetition range", () => {
    const program = createValidProgram();

    program.weeks[0].days[0].exercises[0].repsMin = 15;
    program.weeks[0].days[0].exercises[0].repsMax = 8;

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });

  it("rejects duplicate exercise sortOrder", () => {
    const program = createValidProgram();

    program.weeks[0].days[0].exercises.push({
      exerciseId: "550e8400-e29b-41d4-a716-446655440001",
      sortOrder: 0,
      targetSets: 3,
      repsMin: 10,
      repsMax: 12,
      restSeconds: 60,
    });

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });

  it("rejects non-sequential week numbers", () => {
    const program = createValidProgram();

    program.durationWeeks = 2;

    program.weeks = [
      {
        ...program.weeks[0],
        weekNumber: 2,
      },
      {
        ...program.weeks[0],
        weekNumber: 3,
      },
    ];

    expect(() =>
      validateProgramStructure(program),
    ).toThrow(BadRequestException);
  });
});