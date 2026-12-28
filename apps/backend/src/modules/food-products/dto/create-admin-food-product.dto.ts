import {
  IsIn,
  IsOptional,
} from "class-validator";

import { CreateFoodProductDto } from "./create-food-product.dto.js";

export class CreateAdminFoodProductDto
  extends CreateFoodProductDto {
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  publicationStatus?: "DRAFT" | "PUBLISHED";
}