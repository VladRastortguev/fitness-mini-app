import { IsDateString } from "class-validator";

export class DiaryDateDto {
  @IsDateString()
  date!: string;
}