import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

export class UpdateProfileDto {
  @IsOptional()
  @IsDateString()
  birthDate?: string | null;

  @IsOptional()
  @IsIn(["FEMALE", "MALE"])
  calculationSex?: "FEMALE" | "MALE" | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(50)
  @Max(250)
  heightCm?: number | null;

  @IsOptional()
  @IsIn(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
  trainingExperience?:
    | "BEGINNER"
    | "INTERMEDIATE"
    | "ADVANCED"
    | null;

  @IsOptional()
  @IsIn([
    "SEDENTARY",
    "LIGHTLY_ACTIVE",
    "MODERATELY_ACTIVE",
    "VERY_ACTIVE",
    "EXTRA_ACTIVE",
  ])
  activityLevel?:
    | "SEDENTARY"
    | "LIGHTLY_ACTIVE"
    | "MODERATELY_ACTIVE"
    | "VERY_ACTIVE"
    | "EXTRA_ACTIVE"
    | null;
}