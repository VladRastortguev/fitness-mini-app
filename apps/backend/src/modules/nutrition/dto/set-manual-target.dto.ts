import {
  IsIn,
  IsNumber,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

import { Type } from "class-transformer";

import { MacroTargetDto } from "./macro-target.dto.js";

export class SetManualTargetDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(500)
  @Max(10000)
  targetCalories!: number;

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

  @ValidateNested()
  @Type(() => MacroTargetDto)
  macros!: MacroTargetDto;
}