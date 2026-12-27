import {
  describe,
  expect,
  it,
} from "vitest";

import {
  canCompleteWorkout,
  calculateSetProgress,
  hasActualMeasurement,
  isValidWeightKg,
} from "./workout-session.rules.js";

describe("Workout session rules", () => {
  describe("hasActualMeasurement", () => {
    it("accepts completed repetitions", () => {
      expect(
        hasActualMeasurement(12, null),
      ).toBe(true);
    });

    it("accepts duration", () => {
      expect(
        hasActualMeasurement(null, 60),
      ).toBe(true);
    });

    it("rejects empty measurements", () => {
      expect(
        hasActualMeasurement(null, null),
      ).toBe(false);
    });

    it("accepts zero repetitions", () => {
      expect(
        hasActualMeasurement(0, null),
      ).toBe(true);
    });
  });

  describe("canCompleteWorkout", () => {
    it("allows completion with at least one set", () => {
      expect(
        canCompleteWorkout(1),
      ).toBe(true);
    });

    it("allows completion with multiple sets", () => {
      expect(
        canCompleteWorkout(10),
      ).toBe(true);
    });

    it("rejects an empty workout", () => {
      expect(
        canCompleteWorkout(0),
      ).toBe(false);
    });

    it("rejects negative values", () => {
      expect(
        canCompleteWorkout(-1),
      ).toBe(false);
    });
  });

  describe("isValidWeightKg", () => {
    it.each([
      ["0", true],
      ["20", true],
      ["25.5", true],
      ["25.50", true],
      ["100000", true],
      ["-10", false],
      ["1.234", false],
      ["abc", false],
      ["", false],
    ])(
      "validates weight %s",
      (weight, expected) => {
        expect(
          isValidWeightKg(weight),
        ).toBe(expected);
      },
    );
  });

  describe("calculateSetProgress", () => {
    it("calculates progress", () => {
      expect(
        calculateSetProgress(2, 4),
      ).toBe(50);
    });

    it("returns 100 when all sets are completed", () => {
      expect(
        calculateSetProgress(4, 4),
      ).toBe(100);
    });

    it("returns zero when there is no work", () => {
      expect(
        calculateSetProgress(0, 0),
      ).toBe(0);
    });

    it("rejects invalid counts", () => {
      expect(
        calculateSetProgress(5, 4),
      ).toBe(0);
    });
  });
});