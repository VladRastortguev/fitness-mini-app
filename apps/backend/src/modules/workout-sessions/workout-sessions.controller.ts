import {
  Body,
  Controller,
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

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import { WorkoutSessionsService } from "./workout-sessions.service.js";

import { UpdateWorkoutSetDto } from "./dto/update-workout-set.dto.js";

import { UpdateWorkoutSessionDto } from "./dto/update-workout-session.dto.js";

import { WorkoutHistoryQueryDto } from "./dto/workout-history-query.dto.js";

import { UpdatePersonalDayDto } from "./dto/update-personal-day.dto.js";

import { UpdatePersonalExercisesDto } from "./dto/update-personal-exercises.dto.js";

@Controller("me")
@UseGuards(AuthGuard)
export class WorkoutSessionsController {
  constructor(
    private readonly workoutSessionsService: WorkoutSessionsService,
  ) {}

  // ---------------------------------------------------------------------------
  // START WORKOUT
  // ---------------------------------------------------------------------------

  @Post(
    "scheduled-workouts/:scheduledWorkoutId/start",
  )
  async startWorkout(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "scheduledWorkoutId",
      new ParseUUIDPipe({ version: "4" }),
    )
    scheduledWorkoutId: string,
  ) {
    return this.workoutSessionsService.startWorkout(
      auth.userId,
      scheduledWorkoutId,
    );
  }

  // ---------------------------------------------------------------------------
  // GET SESSION
  // ---------------------------------------------------------------------------

  @Get("workout-sessions/:sessionId")
  async getSession(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "sessionId",
      new ParseUUIDPipe({ version: "4" }),
    )
    sessionId: string,
  ) {
    return this.workoutSessionsService.getSession(
      auth.userId,
      sessionId,
    );
  }

  @Get(
    "program-assignments/:assignmentId/days",
  )
  async getPersonalDays(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
  ) {
    return this.workoutSessionsService.getPersonalDays(
      auth.userId,
      assignmentId,
    );
  }

  // ---------------------------------------------------------------------------
  // UPDATE SESSION NOTES
  // ---------------------------------------------------------------------------

  @Patch("workout-sessions/:sessionId")
  async updateSession(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "sessionId",
      new ParseUUIDPipe({ version: "4" }),
    )
    sessionId: string,
    @Body() dto: UpdateWorkoutSessionDto,
  ) {
    return this.workoutSessionsService.updateSession(
      auth.userId,
      sessionId,
      dto,
    );
  }

  // ---------------------------------------------------------------------------
  // UPDATE SET
  // ---------------------------------------------------------------------------

  @Patch(
    "workout-sessions/:sessionId/sets/:setId",
  )
  async updateSet(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "sessionId",
      new ParseUUIDPipe({ version: "4" }),
    )
    sessionId: string,
    @Param(
      "setId",
      new ParseUUIDPipe({ version: "4" }),
    )
    setId: string,
    @Body() dto: UpdateWorkoutSetDto,
  ) {
    return this.workoutSessionsService.updateSet(
      auth.userId,
      sessionId,
      setId,
      dto,
    );
  }

  // ---------------------------------------------------------------------------
  // ADD SET
  // ---------------------------------------------------------------------------

  @Post(
    "workout-sessions/:sessionId/exercises/:exerciseId/sets",
  )
  async addSet(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "sessionId",
      new ParseUUIDPipe({ version: "4" }),
    )
    sessionId: string,
    @Param(
      "exerciseId",
      new ParseUUIDPipe({ version: "4" }),
    )
    exerciseId: string,
  ) {
    return this.workoutSessionsService.addSet(
      auth.userId,
      sessionId,
      exerciseId,
    );
  }

  // ---------------------------------------------------------------------------
  // COMPLETE
  // ---------------------------------------------------------------------------

  @Post(
    "workout-sessions/:sessionId/complete",
  )
  async completeSession(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "sessionId",
      new ParseUUIDPipe({ version: "4" }),
    )
    sessionId: string,
  ) {
    return this.workoutSessionsService.completeSession(
      auth.userId,
      sessionId,
    );
  }

  // ---------------------------------------------------------------------------
  // CANCEL / INTERRUPT
  // ---------------------------------------------------------------------------

  @Post(
    "workout-sessions/:sessionId/cancel",
  )
  async cancelSession(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "sessionId",
      new ParseUUIDPipe({ version: "4" }),
    )
    sessionId: string,
  ) {
    return this.workoutSessionsService.cancelSession(
      auth.userId,
      sessionId,
    );
  }

  // ---------------------------------------------------------------------------
  // SKIP SCHEDULED WORKOUT
  // ---------------------------------------------------------------------------

  @Post(
    "scheduled-workouts/:scheduledWorkoutId/skip",
  )
  async skipScheduledWorkout(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "scheduledWorkoutId",
      new ParseUUIDPipe({ version: "4" }),
    )
    scheduledWorkoutId: string,
  ) {
    return this.workoutSessionsService.skipScheduledWorkout(
      auth.userId,
      scheduledWorkoutId,
    );
  }

  // ---------------------------------------------------------------------------
  // HISTORY
  // ---------------------------------------------------------------------------

  @Get("workout-history")
  async getHistory(
    @CurrentAuth() auth: AuthContext,
    @Query() query: WorkoutHistoryQueryDto,
  ) {
    return this.workoutSessionsService.getHistory(
      auth.userId,
      query,
    );
  }

  // ---------------------------------------------------------------------------
  // PERSONAL PROGRAM EDITING
  // ---------------------------------------------------------------------------

  @Patch(
    "program-assignments/:assignmentId/days/:dayId",
  )
  async updatePersonalDay(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
    @Param(
      "dayId",
      new ParseUUIDPipe({ version: "4" }),
    )
    dayId: string,
    @Body() dto: UpdatePersonalDayDto,
  ) {
    return this.workoutSessionsService.updatePersonalDay(
      auth.userId,
      assignmentId,
      dayId,
      dto,
    );
  }

  @Put(
    "program-assignments/:assignmentId/days/:dayId/exercises",
  )
  async replacePersonalExercises(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
    @Param(
      "dayId",
      new ParseUUIDPipe({ version: "4" }),
    )
    dayId: string,
    @Body() dto: UpdatePersonalExercisesDto,
  ) {
    return this.workoutSessionsService.replacePersonalExercises(
      auth.userId,
      assignmentId,
      dayId,
      dto,
    );
  }
}

