import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";

export class QueryExercisesDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn([
    "BEGINNER",
    "INTERMEDIATE",
    "ADVANCED",
  ])
  difficulty?: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

  @IsOptional()
  @IsUUID("4")
  muscleGroupId?: string;

  @IsOptional()
  @IsUUID("4")
  equipmentId?: string;

  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED", "ARCHIVED"])
  publicationStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}