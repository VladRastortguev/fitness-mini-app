    import {
  IsDateString,
  IsOptional,
} from "class-validator";

export class UpdateMenstrualPeriodDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;
}