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

import { UserProgramsService } from "./user-programs.service.js";

import { CreateAssignmentDto } from "./dto/create-assignment.dto.js";

import { UpdateScheduleDto } from "./dto/update-schedule.dto.js";

import { CalendarQueryDto } from "./dto/calendar-query.dto.js";

import { RescheduleWorkoutDto } from "./dto/reschedule-workout.dto.js";

@Controller("me")
@UseGuards(AuthGuard)
export class UserProgramsController {
  constructor(
    private readonly userProgramsService: UserProgramsService,
  ) {}

  // ---------------------------------------------------------------------------
  // ASSIGNMENTS
  // ---------------------------------------------------------------------------

  @Get("program-assignments")
  async listAssignments(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.userProgramsService.listAssignments(
      auth.userId,
    );
  }

  @Get("program-assignment")
  async getActiveAssignment(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.userProgramsService.getActiveAssignment(
      auth.userId,
    );
  }

  @Post("program-assignments")
  async createAssignment(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.userProgramsService.createAssignment(
      auth.userId,
      dto,
    );
  }

  // ---------------------------------------------------------------------------
  // PAUSE / RESUME / COMPLETE
  // ---------------------------------------------------------------------------

  @Post("program-assignments/:assignmentId/pause")
  async pauseAssignment(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
  ) {
    return this.userProgramsService.pauseAssignment(
      auth.userId,
      assignmentId,
    );
  }

  @Post("program-assignments/:assignmentId/resume")
  async resumeAssignment(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
  ) {
    return this.userProgramsService.resumeAssignment(
      auth.userId,
      assignmentId,
    );
  }

  @Post("program-assignments/:assignmentId/complete")
  async completeAssignment(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
  ) {
    return this.userProgramsService.completeAssignment(
      auth.userId,
      assignmentId,
    );
  }

  // ---------------------------------------------------------------------------
  // SCHEDULE
  // ---------------------------------------------------------------------------

  @Put("program-assignments/:assignmentId/schedule")
  async updateSchedule(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "assignmentId",
      new ParseUUIDPipe({ version: "4" }),
    )
    assignmentId: string,
    @Body() dto: UpdateScheduleDto,
  ) {
    return this.userProgramsService.updateSchedule(
      auth.userId,
      assignmentId,
      dto,
    );
  }

  // ---------------------------------------------------------------------------
  // CALENDAR
  // ---------------------------------------------------------------------------

  @Get("calendar")
  async getCalendar(
    @CurrentAuth() auth: AuthContext,
    @Query() query: CalendarQueryDto,
  ) {
    return this.userProgramsService.getCalendar(
      auth.userId,
      query,
    );
  }

  // ---------------------------------------------------------------------------
  // ONE-TIME RESCHEDULE
  // ---------------------------------------------------------------------------

  @Patch(
    "scheduled-workouts/:scheduledWorkoutId/reschedule",
  )
  async rescheduleWorkout(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "scheduledWorkoutId",
      new ParseUUIDPipe({ version: "4" }),
    )
    scheduledWorkoutId: string,
    @Body() dto: RescheduleWorkoutDto,
  ) {
    return this.userProgramsService.rescheduleWorkout(
      auth.userId,
      scheduledWorkoutId,
      dto,
    );
  }
}