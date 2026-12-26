import { IsIn, IsOptional } from "class-validator";

import { UpdateExerciseDto } from "./update-exercise.dto.js";

export class UpdateAdminExerciseDto extends UpdateExerciseDto {
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  publicationStatus?: "DRAFT" | "PUBLISHED";
}