import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf
} from "class-validator";

import { Type } from "class-transformer";

import { MEASUREMENT_TYPES } from "./create-measurement.dto.js";

import type {
  MeasurementType,
} from "./create-measurement.dto.js";

export class UpdateMeasurementDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(MEASUREMENT_TYPES)
  measurementType?: MeasurementType;

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(500)
  value?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsDateString()
  measuredAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}