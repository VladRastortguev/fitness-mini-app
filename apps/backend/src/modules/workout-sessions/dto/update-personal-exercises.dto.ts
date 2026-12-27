import { Type } from "class-transformer";

import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

export class PersonalExerciseDto {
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

export class UpdatePersonalExercisesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PersonalExerciseDto)
  exercises!: PersonalExerciseDto[];
}