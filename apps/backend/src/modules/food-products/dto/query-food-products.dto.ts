import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";

export class QueryFoodProductsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsUUID("4")
  categoryId?: string;

  @IsOptional()
  @IsIn([
    "DRAFT",
    "PUBLISHED",
    "ARCHIVED",
  ])
  publicationStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}