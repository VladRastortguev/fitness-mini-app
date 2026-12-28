import {
  Controller,
  Get,
  Query,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { AnalyticsService } from "./analytics.service.js";
import { AnalyticsRangeDto } from "./dto/analytics-range.dto.js";

@Controller("me/analytics")
@UseGuards(AuthGuard)
export class AnalyticsController {
  constructor(
    private readonly service: AnalyticsService,
  ) {}

  @Get("overview")
  async overview(
    @CurrentAuth() auth: AuthContext,
    @Query() range: AnalyticsRangeDto,
  ) {
    return this.service.getOverview(
      auth.userId,
      range,
    );
  }

  @Get("training")
  async training(
    @CurrentAuth() auth: AuthContext,
    @Query() range: AnalyticsRangeDto,
  ) {
    return this.service.getTraining(
      auth.userId,
      range,
    );
  }

  @Get("body")
  async body(
    @CurrentAuth() auth: AuthContext,
    @Query() range: AnalyticsRangeDto,
  ) {
    return this.service.getBody(
      auth.userId,
      range,
    );
  }

  @Get("nutrition")
  async nutrition(
    @CurrentAuth() auth: AuthContext,
    @Query() range: AnalyticsRangeDto,
  ) {
    return this.service.getNutrition(
      auth.userId,
      range,
    );
  }
}