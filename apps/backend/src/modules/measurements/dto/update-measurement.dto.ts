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

import { MEASUREMENT_TYPES } from "./create-measurement.dto.js";

import type {
  MeasurementType,
} from "./create-measurement.dto.js";

export class UpdateMeasurementDto {
  @IsOptional()
  @IsIn(MEASUREMENT_TYPES)
  measurementType?: MeasurementType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(500)
  value?: number;

  @IsOptional()
  @IsDateString()
  measuredAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}