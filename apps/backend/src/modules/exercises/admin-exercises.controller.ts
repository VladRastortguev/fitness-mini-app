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

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";

import { Roles } from "../../common/decorators/roles.decorator.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { ExercisesService } from "./exercises.service.js";

import { CreateAdminExerciseDto } from "./dto/create-admin-exercise.dto.js";
import { UpdateAdminExerciseDto } from "./dto/update-admin-exercise.dto.js";
import { QueryExercisesDto } from "./dto/query-exercises.dto.js";

@Controller("admin/exercises")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminExercisesController {
  constructor(
    private readonly exercisesService: ExercisesService,
  ) {}

  @Get()
  async list(
    @Query() query: QueryExercisesDto,
  ) {
    return this.exercisesService.listAdmin(query);
  }

  @Get(":exerciseId/dependencies")
  async getDependencies(
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
  ) {
    return this.exercisesService.getDependencies(
      exerciseId,
    );
  }

  @Get(":exerciseId")
  async get(
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
  ) {
    return this.exercisesService.getAdmin(
      exerciseId,
    );
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateAdminExerciseDto,
  ) {
    return this.exercisesService.createAdmin(
      auth,
      dto,
    );
  }

  @Patch(":exerciseId")
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
    @Body() dto: UpdateAdminExerciseDto,
  ) {
    return this.exercisesService.updateAdmin(
      auth,
      exerciseId,
      dto,
    );
  }

  @Post(":exerciseId/archive")
  async archive(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
  ) {
    return this.exercisesService.archiveAdmin(
      auth,
      exerciseId,
    );
  }
}