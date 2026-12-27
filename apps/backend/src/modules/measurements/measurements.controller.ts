import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import { AuthGuard } from "../../common/guards/auth.guard.js";

import { MeasurementsService } from "./measurements.service.js";

import { CreateMeasurementDto } from "./dto/create-measurement.dto.js";
import { UpdateMeasurementDto } from "./dto/update-measurement.dto.js";
import { QueryMeasurementsDto } from "./dto/query-measurements.dto.js";

@Controller("me/measurements")
@UseGuards(AuthGuard)
export class MeasurementsController {
  constructor(
    private readonly measurementsService: MeasurementsService,
  ) {}

  @Get()
  async getMeasurements(
    @CurrentAuth() auth: AuthContext,
    @Query() query: QueryMeasurementsDto,
  ) {
    return this.measurementsService.getMeasurements(
      auth.userId,
      query,
    );
  }

  @Post()
  async createMeasurement(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateMeasurementDto,
  ) {
    return this.measurementsService.createMeasurement(
      auth.userId,
      dto,
    );
  }

  @Patch(":measurementId")
  async updateMeasurement(
    @CurrentAuth() auth: AuthContext,
    @Param("measurementId") measurementId: string,
    @Body() dto: UpdateMeasurementDto,
  ) {
    return this.measurementsService.updateMeasurement(
      auth.userId,
      measurementId,
      dto,
    );
  }

  @Delete(":measurementId")
  async deleteMeasurement(
    @CurrentAuth() auth: AuthContext,
    @Param("measurementId") measurementId: string,
  ) {
    return this.measurementsService.deleteMeasurement(
      auth.userId,
      measurementId,
    );
  }
}