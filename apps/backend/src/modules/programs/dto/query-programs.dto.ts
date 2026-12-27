import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class QueryProgramsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn([
    "WEIGHT_LOSS",
    "MUSCLE_GAIN",
    "MAINTAIN_WEIGHT",
    "GENERAL_FITNESS",
    "STRENGTH",
  ])
  goalType?:
    | "WEIGHT_LOSS"
    | "MUSCLE_GAIN"
    | "MAINTAIN_WEIGHT"
    | "GENERAL_FITNESS"
    | "STRENGTH";

  @IsOptional()
  @IsIn([
    "BEGINNER",
    "INTERMEDIATE",
    "ADVANCED",
  ])
  difficulty?:
    | "BEGINNER"
    | "INTERMEDIATE"
    | "ADVANCED";

  @IsOptional()
  @IsIn([
    "DRAFT",
    "PUBLISHED",
    "ARCHIVED",
  ])
  publicationStatus?:
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";
}