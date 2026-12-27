import {
  IsOptional,
  IsString,
  Matches,
  IsInt,
  Min,
  Max,
} from "class-validator";

import { Type } from "class-transformer";

export class CalendarQueryDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 50;
}