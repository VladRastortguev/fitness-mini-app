import { IsDateString } from "class-validator";

export class AnalyticsRangeDto {
  @IsDateString()
  from!: string;

  @IsDateString()
  to!: string;
}