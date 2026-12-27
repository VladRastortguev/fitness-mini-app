import {
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class UpdateWorkoutSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string | null;
}