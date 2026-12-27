import {
  IsString,
  Matches,
} from "class-validator";

export class RescheduleWorkoutDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  newDate!: string;
}