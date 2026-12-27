import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

export const MEASUREMENT_TYPES = [
  "WEIGHT",
  "BODY_FAT_PERCENT",
  "WAIST",
  "CHEST",
  "HIPS",
  "THIGH",
  "ARM",
] as const;

export type MeasurementType =
  (typeof MEASUREMENT_TYPES)[number];

export class CreateMeasurementDto {
  @IsIn(MEASUREMENT_TYPES)
  measurementType!: MeasurementType;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(500)
  value!: number;

  @IsOptional()
  @IsDateString()
  measuredAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}