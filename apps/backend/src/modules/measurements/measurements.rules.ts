import {
  BadRequestException,
} from "@nestjs/common";

import type {
  MeasurementType,
} from "./dto/create-measurement.dto.js";

export type MeasurementUnit =
  | "KG"
  | "CM"
  | "PERCENT";

export function getMeasurementUnit(
  type: MeasurementType,
): MeasurementUnit {
  switch (type) {
    case "WEIGHT":
      return "KG";

    case "BODY_FAT_PERCENT":
      return "PERCENT";

    case "WAIST":
    case "CHEST":
    case "HIPS":
    case "THIGH":
    case "ARM":
      return "CM";

    default:
      throw new BadRequestException(
        "Unsupported measurement type.",
      );
  }
}

export function validateMeasurementValue(
  type: MeasurementType,
  value: number,
): void {
  if (
    !Number.isFinite(value) ||
    value <= 0
  ) {
    throw new BadRequestException(
      "Measurement value must be positive.",
    );
  }

  let min = 0.01;
  let max = 500;

  switch (type) {
    case "WEIGHT":
      min = 0.1;
      max = 500;
      break;

    case "BODY_FAT_PERCENT":
      min = 0.1;
      max = 80;
      break;

    case "WAIST":
    case "CHEST":
    case "HIPS":
    case "THIGH":
    case "ARM":
      min = 1;
      max = 300;
      break;
  }

  if (value < min || value > max) {
    throw new BadRequestException(
      `Invalid value for measurement type ${type}.`,
    );
  }
}

export function normalizeMeasuredAt(
  value?: string,
): Date {
  if (!value) {
    return new Date();
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(
      `${value}T12:00:00.000Z`,
    );

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      throw new BadRequestException(
        "Invalid measurement date.",
      );
    }

    return date;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(
      "Invalid measurement date.",
    );
  }

  return date;
}

export function getDateStart(
  value: string,
): Date {
  const datePart = value.slice(0, 10);

  const date = new Date(
    `${datePart}T00:00:00.000Z`,
  );

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(
      "Invalid start date.",
    );
  }

  return date;
}

export function getDateEndExclusive(
  value: string,
): Date {
  const date = getDateStart(value);

  date.setUTCDate(
    date.getUTCDate() + 1,
  );

  return date;
}