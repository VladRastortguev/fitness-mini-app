import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

export class UpdateDiaryEntryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100000)
  quantity?: number;

  @IsOptional()
  @IsIn([
    "BREAKFAST",
    "LUNCH",
    "DINNER",
    "SNACK",
  ])
  mealType?:
    | "BREAKFAST"
    | "LUNCH"
    | "DINNER"
    | "SNACK";

  @IsOptional()
  @IsDateString()
  eatenAt?: string;
}