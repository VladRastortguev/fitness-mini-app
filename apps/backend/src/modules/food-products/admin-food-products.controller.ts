import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";

import { FoodProductsService } from "./food-products.service.js";

import { QueryFoodProductsDto } from "./dto/query-food-products.dto.js";
import { CreateAdminFoodProductDto } from "./dto/create-admin-food-product.dto.js";
import { UpdateAdminFoodProductDto } from "./dto/update-admin-food-product.dto.js";
import {
  CreateFoodCategoryDto,
  UpdateFoodCategoryDto,
} from "./dto/food-category.dto.js";

// ============================================================
// ADMIN FOOD PRODUCTS
// ============================================================

@Controller("admin/food-products")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminFoodProductsController {
  constructor(
    private readonly foodProductsService: FoodProductsService,
  ) {}

  @Get()
  async list(
    @Query() query: QueryFoodProductsDto,
  ) {
    return this.foodProductsService.listAdmin(query);
  }

  @Get(":productId/dependencies")
  async getDependencies(
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
  ) {
    return this.foodProductsService.getDependencies(productId);
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateAdminFoodProductDto,
  ) {
    return this.foodProductsService.createAdmin(
      auth,
      dto,
      dto.publicationStatus ?? "DRAFT",
    );
  }

  @Patch(":productId")
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
    @Body() dto: UpdateAdminFoodProductDto,
  ) {
    return this.foodProductsService.updateAdmin(
      auth,
      productId,
      dto,
      dto.publicationStatus,
    );
  }

  @Post(":productId/archive")
  async archive(
    @CurrentAuth() auth: AuthContext,
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
  ) {
    return this.foodProductsService.archiveAdmin(
      auth,
      productId,
    );
  }
}

// ============================================================
// ADMIN FOOD CATEGORIES
// ============================================================

@Controller("admin/food-categories")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminFoodCategoriesController {
  constructor(
    private readonly foodProductsService: FoodProductsService,
  ) {}

  @Get()
  async list() {
    return this.foodProductsService.getCategories();
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateFoodCategoryDto,
  ) {
    return this.foodProductsService.createCategory(
      auth,
      dto.name,
      dto.slug,
    );
  }

  @Patch(":categoryId")
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "categoryId",
      new ParseUUIDPipe({ version: "4" }),
    )
    categoryId: string,
    @Body() dto: UpdateFoodCategoryDto,
  ) {
    return this.foodProductsService.updateCategory(
      auth,
      categoryId,
      dto,
    );
  }
}