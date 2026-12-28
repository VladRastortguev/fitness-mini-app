import {
  IsBoolean,
  IsInt,
  IsOptional,
  Max,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

export class UpdateCycleSettingsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(21)
  @Max(45)
  averageCycleLengthDays?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  averagePeriodLengthDays?: number | null;

  @IsOptional()
  @IsBoolean()
  predictionsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  trackingEnabled?: boolean;
}