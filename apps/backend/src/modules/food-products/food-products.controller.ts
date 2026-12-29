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

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { FoodProductsService } from "./food-products.service.js";
import { CreateFoodProductDto } from "./dto/create-food-product.dto.js";
import { UpdateFoodProductDto } from "./dto/update-food-product.dto.js";
import { QueryFoodProductsDto } from "./dto/query-food-products.dto.js";

@Controller("food-categories")
@UseGuards(AuthGuard)
export class FoodCategoriesController {
  constructor(
    private readonly service: FoodProductsService,
  ) {}

  @Get()
  async list() {
    return this.service.getCategories();
  }
}

@Controller("food-products")
@UseGuards(AuthGuard)
export class FoodProductsController {
  constructor(
    private readonly service: FoodProductsService,
  ) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query() query: QueryFoodProductsDto,
  ) {
    return this.service.listForUser(
      auth.userId,
      query,
    );
  }

  @Get(":productId")
  async get(
    @CurrentAuth() auth: AuthContext,
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
  ) {
    return this.service.getForUser(
      productId,
      auth.userId,
    );
  }
}

@Controller("me/food-products")
@UseGuards(AuthGuard)
export class MyFoodProductsController {
  constructor(
    private readonly service: FoodProductsService,
  ) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query() query: QueryFoodProductsDto,
  ) {
    return this.service.listPersonal(
      auth.userId,
      query,
    );
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateFoodProductDto,
  ) {
    return this.service.createPersonal(
      auth.userId,
      dto,
    );
  }

  @Patch(":productId")
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
    @Body() dto: UpdateFoodProductDto,
  ) {
    return this.service.updatePersonal(
      auth.userId,
      productId,
      dto,
    );
  }

  @Post(":productId/submit")
  async submit(
    @CurrentAuth() auth: AuthContext,
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
  ) {
    return this.service.submitPersonal(
      auth.userId,
      productId,
    );
  }

  @Post(":productId/archive")
  async archive(
    @CurrentAuth() auth: AuthContext,
    @Param("productId", new ParseUUIDPipe({ version: "4" }))
    productId: string,
  ) {
    return this.service.archivePersonal(
      auth.userId,
      productId,
    );
  }
}