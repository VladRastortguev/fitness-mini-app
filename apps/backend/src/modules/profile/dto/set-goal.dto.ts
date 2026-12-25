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

export class SetGoalDto {
  @IsIn([
    "WEIGHT_LOSS",
    "MUSCLE_GAIN",
    "MAINTAIN_WEIGHT",
    "GENERAL_FITNESS",
    "STRENGTH",
  ])
  goalType!:
    | "WEIGHT_LOSS"
    | "MUSCLE_GAIN"
    | "MAINTAIN_WEIGHT"
    | "GENERAL_FITNESS"
    | "STRENGTH";

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100000)
  targetValue?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  targetUnit?: string | null;

  @IsOptional()
  @IsDateString()
  targetDate?: string | null;
}