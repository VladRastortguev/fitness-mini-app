import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class UpdateWorkoutSetDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  completedReps?: number | null;

  /**
   * Decimal хранится как строка.
   *
   * Например:
   * "25"
   * "25.5"
   * "25.50"
   */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,6}(\.\d{1,2})?$/)
  weightKg?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSeconds?: number | null;

  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;
}