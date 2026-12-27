import { Type } from "class-transformer";

import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export type ProgramGoalType =
  | "WEIGHT_LOSS"
  | "MUSCLE_GAIN"
  | "MAINTAIN_WEIGHT"
  | "GENERAL_FITNESS"
  | "STRENGTH";

export type ProgramDifficulty =
  | "BEGINNER"
  | "INTERMEDIATE"
  | "ADVANCED";

export type ProgramPublicationStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

export type ProgramModerationStatus =
  | "NOT_REQUIRED"
  | "NOT_SUBMITTED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export class ProgramExerciseDto {
  @IsUUID("4")
  exerciseId!: string;

  @IsInt()
  @Min(0)
  @Max(100)
  sortOrder!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  targetSets?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  repsMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  repsMax?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  targetDurationSeconds?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(7200)
  restSeconds?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class ProgramDayDto {
  @IsInt()
  @Min(1)
  @Max(7)
  slotNumber!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsBoolean()
  isRestDay!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProgramExerciseDto)
  @ArrayMaxSize(30)
  exercises!: ProgramExerciseDto[];
}

export class ProgramWeekDto {
  @IsInt()
  @Min(1)
  @Max(52)
  weekNumber!: number;

  @IsArray()
  @ArrayMinSize(7)
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => ProgramDayDto)
  days!: ProgramDayDto[];
}

export class ProgramContentDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsIn([
    "WEIGHT_LOSS",
    "MUSCLE_GAIN",
    "MAINTAIN_WEIGHT",
    "GENERAL_FITNESS",
    "STRENGTH",
  ])
  goalType!: ProgramGoalType;

  @IsIn([
    "BEGINNER",
    "INTERMEDIATE",
    "ADVANCED",
  ])
  difficulty!: ProgramDifficulty;

  @IsInt()
  @Min(1)
  @Max(52)
  durationWeeks!: number;

  @IsOptional()
  @IsUUID("4")
  coverMediaId?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(52)
  @ValidateNested({ each: true })
  @Type(() => ProgramWeekDto)
  weeks!: ProgramWeekDto[];
}

/**
 * DTO создания и полного обновления
 * личной программы пользователя.
 */
export class CreateProgramDto extends ProgramContentDto {}

export class UpdateProgramDto extends ProgramContentDto {}

/**
 * DTO административной программы.
 *
 * Администратор может создавать черновики
 * и сразу публиковать проверенные программы.
 */
export class AdminProgramDto extends ProgramContentDto {
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  publicationStatus?: "DRAFT" | "PUBLISHED";
}