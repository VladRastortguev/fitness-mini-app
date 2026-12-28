import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { NutritionService } from "./nutrition.service.js";

import { SetManualTargetDto } from "./dto/set-manual-target.dto.js";
import { ConfirmCalculationDto } from "./dto/confirm-calculation.dto.js";
import { CalculateTargetDto } from "./dto/calculate-target.dto.js";
import { CreateDiaryEntryDto } from "./dto/create-diary-entry.dto.js";
import { UpdateDiaryEntryDto } from "./dto/update-diary-entry.dto.js";
import { DiaryDateDto } from "./dto/diary-date.dto.js";

@Controller("me")
@UseGuards(AuthGuard)
export class NutritionController {
  constructor(
    private readonly service: NutritionService,
  ) {}

  @Get("nutrition-targets/current")
  async getCurrentTarget(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.getCurrentTarget(
      auth.userId,
    );
  }

  @Post("nutrition-targets/calculate")
  async calculate(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CalculateTargetDto,
  ) {
    return this.service.calculatePreview(
      auth.userId,
      dto.goalType,
    );
  }

  @Post("nutrition-targets/confirm")
  async confirm(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: ConfirmCalculationDto,
  ) {
    return this.service.confirmCalculation(
      auth.userId,
      dto,
    );
  }

  @Put("nutrition-targets/manual")
  async setManual(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: SetManualTargetDto,
  ) {
    return this.service.setManualTarget(
      auth.userId,
      dto,
    );
  }

  @Get("nutrition/diary")
  async diary(
    @CurrentAuth() auth: AuthContext,
    @Query() query: DiaryDateDto,
  ) {
    return this.service.getDiary(
      auth.userId,
      query.date,
    );
  }

  @Post("nutrition/diary-entries")
  async addEntry(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateDiaryEntryDto,
  ) {
    return this.service.addDiaryEntry(
      auth.userId,
      dto,
    );
  }

  @Patch("nutrition/diary-entries/:entryId")
  async updateEntry(
    @CurrentAuth() auth: AuthContext,
    @Param("entryId", new ParseUUIDPipe({ version: "4" }))
    entryId: string,
    @Body() dto: UpdateDiaryEntryDto,
  ) {
    return this.service.updateDiaryEntry(
      auth.userId,
      entryId,
      dto,
    );
  }

  @Delete("nutrition/diary-entries/:entryId")
  async deleteEntry(
    @CurrentAuth() auth: AuthContext,
    @Param("entryId", new ParseUUIDPipe({ version: "4" }))
    entryId: string,
  ) {
    return this.service.deleteDiaryEntry(
      auth.userId,
      entryId,
    );
  }

  @Get("nutrition/summary")
  async summary(
    @CurrentAuth() auth: AuthContext,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.service.getSummary(
      auth.userId,
      from,
      to,
    );
  }
}