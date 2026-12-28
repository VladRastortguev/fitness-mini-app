import {
  IsDateString,
  IsOptional,
} from "class-validator";

export class CreateMenstrualPeriodDto {
  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;
}