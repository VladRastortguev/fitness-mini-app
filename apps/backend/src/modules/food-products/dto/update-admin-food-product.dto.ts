import {
  IsIn,
  IsOptional,
} from "class-validator";

import { UpdateFoodProductDto } from "./update-food-product.dto.js";

export class UpdateAdminFoodProductDto
  extends UpdateFoodProductDto {
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  publicationStatus?: "DRAFT" | "PUBLISHED";
}