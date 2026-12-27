import {
  BadRequestException,
} from "@nestjs/common";

import {
  getMeasurementUnit,
  validateMeasurementValue,
  normalizeMeasuredAt,
  getDateStart,
  getDateEndExclusive,
} from "./measurements.rules.js";

describe("Measurements rules", () => {
  describe("getMeasurementUnit", () => {
    it("should return KG for weight", () => {
      expect(
        getMeasurementUnit("WEIGHT"),
      ).toBe("KG");
    });

    it("should return PERCENT for body fat", () => {
      expect(
        getMeasurementUnit("BODY_FAT_PERCENT"),
      ).toBe("PERCENT");
    });

    it("should return CM for body circumferences", () => {
      expect(
        getMeasurementUnit("WAIST"),
      ).toBe("CM");

      expect(
        getMeasurementUnit("CHEST"),
      ).toBe("CM");

      expect(
        getMeasurementUnit("HIPS"),
      ).toBe("CM");

      expect(
        getMeasurementUnit("THIGH"),
      ).toBe("CM");

      expect(
        getMeasurementUnit("ARM"),
      ).toBe("CM");
    });
  });

  describe("validateMeasurementValue", () => {
    it("should accept valid weight", () => {
      expect(() =>
        validateMeasurementValue(
          "WEIGHT",
          75.5,
        ),
      ).not.toThrow();
    });

    it("should accept valid body fat percentage", () => {
      expect(() =>
        validateMeasurementValue(
          "BODY_FAT_PERCENT",
          22.5,
        ),
      ).not.toThrow();
    });

    it("should reject zero values", () => {
      expect(() =>
        validateMeasurementValue(
          "WEIGHT",
          0,
        ),
      ).toThrow(BadRequestException);
    });

    it("should reject negative values", () => {
      expect(() =>
        validateMeasurementValue(
          "WAIST",
          -5,
        ),
      ).toThrow(BadRequestException);
    });

    it("should reject unrealistic weight", () => {
      expect(() =>
        validateMeasurementValue(
          "WEIGHT",
          600,
        ),
      ).toThrow(BadRequestException);
    });

    it("should reject body fat above 80 percent", () => {
      expect(() =>
        validateMeasurementValue(
          "BODY_FAT_PERCENT",
          85,
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe("normalizeMeasuredAt", () => {
    it("should normalize date-only value to UTC noon", () => {
      expect(
        normalizeMeasuredAt(
          "2026-12-25",
        ).toISOString(),
      ).toBe(
        "2026-12-25T12:00:00.000Z",
      );
    });

    it("should reject invalid calendar date", () => {
      expect(() =>
        normalizeMeasuredAt(
          "2026-02-31",
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe("date range", () => {
    it("should return UTC day start", () => {
      expect(
        getDateStart(
          "2026-12-25",
        ).toISOString(),
      ).toBe(
        "2026-12-25T00:00:00.000Z",
      );
    });

    it("should return exclusive end of the selected day", () => {
      expect(
        getDateEndExclusive(
          "2026-12-25",
        ).toISOString(),
      ).toBe(
        "2026-12-26T00:00:00.000Z",
      );
    });
  });
});