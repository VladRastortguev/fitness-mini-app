import {
  IsBoolean,
  IsIn,
  IsOptional,
  Matches,
  Max,
  Min,
  IsInt,
} from "class-validator";

import { Type } from "class-transformer";

export class UpdateNotificationPreferenceDto {
  @IsIn([
    "WORKOUT_REMINDER",
    "CYCLE_REMINDER",
  ])
  type!: "WORKOUT_REMINDER" | "CYCLE_REMINDER";

  @IsBoolean()
  enabled!: boolean;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  localTime?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(7)
  leadDays?: number | null;
}