import {
  IsDateString,
  IsIn,
  IsOptional,
} from "class-validator";

import { MEASUREMENT_TYPES } from "./create-measurement.dto.js";

import type {
  MeasurementType,
} from "./create-measurement.dto.js";

export class QueryMeasurementsDto {
  @IsOptional()
  @IsIn(MEASUREMENT_TYPES)
  measurementType?: MeasurementType;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}