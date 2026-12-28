import {
  IsIn,
  ValidateNested,
} from "class-validator";

import { Type } from "class-transformer";

import { MacroTargetDto } from "./macro-target.dto.js";

export class ConfirmCalculationDto {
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