import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  timezone?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/)
  language?: string;

  @IsOptional()
  @IsIn(["KG", "LB"])
  weightUnit?: "KG" | "LB";

  @IsOptional()
  @IsIn(["CM", "INCH"])
  heightUnit?: "CM" | "INCH";
}