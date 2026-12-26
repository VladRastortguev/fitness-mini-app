import { IsIn, IsOptional } from "class-validator";

import { CreateExerciseDto } from "./create-exercise.dto.js";

export class CreateAdminExerciseDto extends CreateExerciseDto {
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  publicationStatus?: "DRAFT" | "PUBLISHED";
}