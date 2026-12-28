import { IsIn } from "class-validator";

export class CalculateTargetDto {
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
}