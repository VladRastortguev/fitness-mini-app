import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  UseGuards,
  Body,
  Query,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { ExercisesService } from "./exercises.service.js";

import { CreateExerciseDto } from "./dto/create-exercise.dto.js";
import { UpdateExerciseDto } from "./dto/update-exercise.dto.js";
import { QueryExercisesDto } from "./dto/query-exercises.dto.js";

@Controller("exercises")
@UseGuards(AuthGuard)
export class ExercisesController {
  constructor(
    private readonly exercisesService: ExercisesService,
  ) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query() query: QueryExercisesDto,
  ) {
    return this.exercisesService.listForUser(
      auth.userId,
      query,
    );
  }

  @Get(":exerciseId")
  async get(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
  ) {
    return this.exercisesService.getForUser(
      exerciseId,
      auth.userId,
    );
  }
}

@Controller("me/exercises")
@UseGuards(AuthGuard)
export class MyExercisesController {
  constructor(
    private readonly exercisesService: ExercisesService,
  ) {}

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateExerciseDto,
  ) {
    return this.exercisesService.createPersonal(
      auth.userId,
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
    @Body() dto: UpdateExerciseDto,
  ) {
    return this.exercisesService.updatePersonal(
      auth.userId,
      exerciseId,
      dto,
    );
  }

  @Post(":exerciseId/submit")
  async submit(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
  ) {
    return this.exercisesService.submitPersonal(
      auth.userId,
      exerciseId,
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
    return this.exercisesService.archivePersonal(
      auth.userId,
      exerciseId,
    );
  }
}

@Controller("exercise-dictionaries")
export class ExerciseDictionaryController {
  constructor(
    private readonly exercisesService: ExercisesService,
  ) {}

  @Get()
  async getDictionaries() {
    return this.exercisesService.getDictionaries();
  }
}