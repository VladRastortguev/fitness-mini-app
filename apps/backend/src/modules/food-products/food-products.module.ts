import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { AdminAuthModule } from "../admin-auth/admin-auth.module.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import {
  FoodCategoriesController,
  FoodProductsController,
  MyFoodProductsController,
} from "./food-products.controller.js";

import {
  AdminFoodCategoriesController,
  AdminFoodProductsController,
} from "./admin-food-products.controller.js";

import { FoodProductsService } from "./food-products.service.js";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminAuthModule,
  ],
  controllers: [
    FoodCategoriesController,
    FoodProductsController,
    MyFoodProductsController,
    AdminFoodProductsController,
    AdminFoodCategoriesController,
  ],
  providers: [
    FoodProductsService,
    RolesGuard,
  ],
  exports: [
    FoodProductsService,
  ],
})
export class FoodProductsModule {}