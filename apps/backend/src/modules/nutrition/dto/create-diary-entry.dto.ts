import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

export class CreateDiaryEntryDto {
  @IsUUID("4")
  foodProductId!: string;

  @IsOptional()
  @IsUUID("4")
  servingId?: string;

  @IsIn([
    "BREAKFAST",
    "LUNCH",
    "DINNER",
    "SNACK",
  ])
  mealType!:
    | "BREAKFAST"
    | "LUNCH"
    | "DINNER"
    | "SNACK";

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100000)
  quantity!: number;

  @IsIn(["GRAM", "MILLILITER", "PORTION"])
  quantityUnit!: "GRAM" | "MILLILITER" | "PORTION";

  @IsOptional()
  @IsDateString()
  eatenAt?: string;
}