import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class TelegramAuthDto {
  @IsString()
  @MinLength(1)
  @MaxLength(16384)
  initData!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  timezone?: string;
}