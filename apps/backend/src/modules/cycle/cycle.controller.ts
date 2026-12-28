import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { CycleService } from "./cycle.service.js";

import { UpdateCycleSettingsDto } from "./dto/update-cycle-settings.dto.js";
import { CreateMenstrualPeriodDto } from "./dto/create-menstrual-period.dto.js";
import { UpdateMenstrualPeriodDto } from "./dto/update-menstrual-period.dto.js";

@Controller("me/cycle")
@UseGuards(AuthGuard)
export class CycleController {
  constructor(
    private readonly service: CycleService,
  ) {}

  @Get("settings")
  async getSettings(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.getSettings(
      auth.userId,
    );
  }

  @Post("consent")
  async grantConsent(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.grantConsent(
      auth.userId,
    );
  }

  @Delete("consent")
  async revokeConsent(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.revokeConsent(
      auth.userId,
    );
  }

  @Put("settings")
  async updateSettings(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: UpdateCycleSettingsDto,
  ) {
    return this.service.updateSettings(
      auth.userId,
      dto,
    );
  }

  @Get("periods")
  async listPeriods(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.listPeriods(
      auth.userId,
    );
  }

  @Post("periods")
  async createPeriod(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateMenstrualPeriodDto,
  ) {
    return this.service.createPeriod(
      auth.userId,
      dto,
    );
  }

  @Patch("periods/:periodId")
  async updatePeriod(
    @CurrentAuth() auth: AuthContext,
    @Param("periodId", new ParseUUIDPipe({ version: "4" }))
    periodId: string,
    @Body() dto: UpdateMenstrualPeriodDto,
  ) {
    return this.service.updatePeriod(
      auth.userId,
      periodId,
      dto,
    );
  }

  @Delete("periods/:periodId")
  async deletePeriod(
    @CurrentAuth() auth: AuthContext,
    @Param("periodId", new ParseUUIDPipe({ version: "4" }))
    periodId: string,
  ) {
    return this.service.deletePeriod(
      auth.userId,
      periodId,
    );
  }

  @Get("calendar")
  async calendar(
    @CurrentAuth() auth: AuthContext,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.service.getCalendar(
      auth.userId,
      from,
      to,
    );
  }
}