import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

export class AdminUsersQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(["USER", "ADMIN", "SUPER_ADMIN"])
  role?: "USER" | "ADMIN" | "SUPER_ADMIN";

  @IsOptional()
  @IsIn(["ACTIVE", "BLOCKED", "DELETED"])
  status?: "ACTIVE" | "BLOCKED" | "DELETED";

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}