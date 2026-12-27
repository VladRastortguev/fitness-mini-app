import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type {
  CreateAssignmentDto,
} from "./dto/create-assignment.dto.js";

import type {
  UpdateScheduleDto,
} from "./dto/update-schedule.dto.js";

import type {
  CalendarQueryDto,
} from "./dto/calendar-query.dto.js";

import type {
  RescheduleWorkoutDto,
} from "./dto/reschedule-workout.dto.js";

import {
  WEEKDAYS,
  addCalendarDays,
  differenceInCalendarDays,
  getDateInTimezone,
  getScheduledDate,
  isValidDateOnly,
  isValidTimezone,
  mapProgramSlotsToWeekdays,
  normalizeWeekdays,
} from "./utils/program-schedule.utils.js";

import type {
  Weekday,
} from "./utils/program-schedule.utils.js";

type AssignmentStatus =
  | "ACTIVE"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED";

type ScheduledStatus =
  | "PLANNED"
  | "COMPLETED"
  | "SKIPPED"
  | "CANCELLED";

type DbExecutor = Pick<
  PrismaService["db"],
  "orm" | "raw" | "execute"
>;

@Injectable()
export class UserProgramsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ===========================================================================
  // TIMEZONE
  // ===========================================================================

  private async getUserTimezone(
    userId: string,
    executor: DbExecutor = this.prisma.db,
  ): Promise<string> {
    const settings = await executor.orm.public.UserSettings
      .whereUnique({ userId })
      .first();

    const timezone = settings?.timezone ?? "UTC";

    if (!isValidTimezone(timezone)) {
      throw new BadRequestException(
        "User timezone is invalid.",
      );
    }

    return timezone;
  }

  private async getToday(
    userId: string,
    executor: DbExecutor = this.prisma.db,
  ): Promise<string> {
    const timezone = await this.getUserTimezone(
      userId,
      executor,
    );

    return getDateInTimezone(
      new Date(),
      timezone,
    );
  }

  // ===========================================================================
  // ASSIGNMENT LIST
  // ===========================================================================

  async listAssignments(
    userId: string,
  ) {
    const assignments = await this.prisma.db.orm.public.UserProgramAssignment
      .where({ userId })
      .orderBy((item) => item.createdAt.desc())
      .limit(100)
      .all();

    if (assignments.length === 0) {
      return {
        items: [],
        total: 0,
        activeAssignmentId: null,
      };
    }

    const assignmentIds = assignments.map(
      (item) => item.id,
    );

    const days = await this.prisma.db.orm.public.UserProgramDay
      .where((item) =>
        item.assignmentId.in(assignmentIds),
      )
      .all();

    const items = assignments.map((assignment) => {
      const assignmentDays = days
        .filter(
          (day) => day.assignmentId === assignment.id,
        );

      const firstWeekDays = assignmentDays
        .filter((day) => day.weekNumber === 1)
        .filter((day) => !day.isRestDay)
        .sort(
          (a, b) => a.slotNumber - b.slotNumber,
        );

      return {
        id: assignment.id,

        programId: assignment.programId,

        programName: assignment.programNameSnapshot,

        sourceProgramVersion:
          assignment.sourceProgramVersion,

        startDate: assignment.startDate,

        status: assignment.status,

        pausedAt:
          assignment.pausedAt?.toISOString() ?? null,

        completedAt:
          assignment.completedAt?.toISOString() ?? null,

        cancelledAt:
          assignment.cancelledAt?.toISOString() ?? null,

        createdAt: assignment.createdAt.toISOString(),

        updatedAt: assignment.updatedAt.toISOString(),

        trainingWeekdays: firstWeekDays.map(
          (day) => day.weekday,
        ),

        trainingDaysPerWeek: firstWeekDays.length,

        totalDays: assignmentDays.length,
      };
    });

    const active = assignments.find(
      (item) => item.status === "ACTIVE",
    );

    return {
      items,
      total: items.length,
      activeAssignmentId: active?.id ?? null,
    };
  }

  // ===========================================================================
  // GET CURRENT ACTIVE ASSIGNMENT
  // ===========================================================================

  async getActiveAssignment(
    userId: string,
  ) {
    const assignment = await this.prisma.db.orm.public.UserProgramAssignment
      .where({
        userId,
        status: "ACTIVE",
      })
      .first();

    if (!assignment) {
      return {
        assignment: null,
      };
    }

    return {
      assignment: await this.getAssignmentDetails(
        userId,
        assignment.id,
      ),
    };
  }

  // ===========================================================================
  // CREATE NEW ASSIGNMENT
  // ===========================================================================

  async createAssignment(
    userId: string,
    dto: CreateAssignmentDto,
  ) {
    if (!isValidDateOnly(dto.startDate)) {
      throw new BadRequestException(
        "Invalid program start date.",
      );
    }

    const today = await this.getToday(userId);

    if (dto.startDate < today) {
      throw new BadRequestException(
        "Program start date cannot be in the past.",
      );
    }

    let selectedWeekdays: Weekday[];

    try {
      selectedWeekdays = normalizeWeekdays(
        dto.trainingWeekdays,
      );
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error
          ? error.message
          : "Invalid weekdays.",
      );
    }

    const program = await this.loadSourceProgram(
      userId,
      dto.programId,
    );

    if (
      program.weeks.length !== program.durationWeeks
    ) {
      throw new ConflictException(
        "Program duration does not match the number of configured weeks.",
      );
    }

    this.validateProgramWeeklyStructure(
      program.weeks,
      program.days,
      selectedWeekdays.length,
      program.exercises,
    );

    const programWeekIds = program.weeks.map(
      (week) => week.id,
    );

    const sourceDays = program.days.filter(
      (day) =>
        programWeekIds.includes(day.programWeekId),
    );

    const exerciseIds = [
      ...new Set(
        program.exercises.map(
          (exercise) => exercise.exerciseId,
        ),
      ),
    ];

    const sourceExerciseRows = exerciseIds.length
      ? await this.prisma.db.orm.public.Exercise
          .where((item) =>
            item.id.in(exerciseIds),
          )
          .all()
      : [];

    const latestProgram = await this.prisma.db.orm.public.WorkoutProgram
      .whereUnique({ id: program.id })
      .first();

    if (
      !latestProgram ||
      latestProgram.version !== program.version
    ) {
      throw new ConflictException(
        "Program was modified during activation. Reload and try again.",
      );
    }

    const exerciseById = new Map(
      sourceExerciseRows.map((exercise) => [
        exercise.id,
        exercise,
      ]),
    );

    for (const exerciseId of exerciseIds) {
      const exercise = exerciseById.get(exerciseId);

      if (
        !exercise ||
        exercise.ownerUserId !== null ||
        exercise.publicationStatus !== "PUBLISHED" ||
        !(
          exercise.moderationStatus === "APPROVED" ||
          exercise.moderationStatus === "NOT_REQUIRED"
        )
      ) {
        throw new ConflictException(
          `The source program contains an unavailable exercise: ${exerciseId}`,
        );
      }
    }

    try {
      const assignmentId = await this.prisma.db.transaction(
        async (tx) => {
          // Проверяем и приостанавливаем предыдущую программу.
          await this.pauseOtherActiveAssignments(
            tx,
            userId,
            today,
          );

          const assignment = await tx.orm.public.UserProgramAssignment.create({
            userId,

            programId: program.id,

            programNameSnapshot: program.name,

            sourceProgramVersion: program.version,

            startDate: dto.startDate,

            status: "ACTIVE",

            pausedAt: null,
            completedAt: null,
            cancelledAt: null,
          });

          const daysByWeek = new Map<
            string,
            typeof sourceDays
          >();

          for (const week of program.weeks) {
            daysByWeek.set(
              week.id,
              sourceDays
                .filter(
                  (day) => day.programWeekId === week.id,
                )
                .sort(
                  (a, b) => a.slotNumber - b.slotNumber,
                ),
            );
          }

          const sourceExercisesByDay = new Map<
            string,
            typeof program.exercises
          >();

          for (const day of sourceDays) {
            sourceExercisesByDay.set(
              day.id,
              program.exercises
                .filter(
                  (exercise) => exercise.programDayId === day.id,
                )
                .sort(
                  (a, b) => a.sortOrder - b.sortOrder,
                ),
            );
          }

          for (const week of program.weeks) {
            const weekDays =
              daysByWeek.get(week.id) ?? [];

            const mapping = mapProgramSlotsToWeekdays(
              weekDays.map((day) => ({
                slotNumber: day.slotNumber,
                isRestDay: day.isRestDay,
              })),
              selectedWeekdays,
            );

            const weekdayBySlot = new Map(
              mapping.map((item) => [
                item.slotNumber,
                item.weekday,
              ]),
            );

            for (const sourceDay of weekDays) {
              const weekday = weekdayBySlot.get(
                sourceDay.slotNumber,
              );

              if (!weekday) {
                throw new ConflictException(
                  "Could not assign weekday to source program day.",
                );
              }

              const userDay = await tx.orm.public.UserProgramDay.create({
                assignmentId: assignment.id,

                sourceProgramDayId: sourceDay.id,

                weekNumber: week.weekNumber,

                slotNumber: sourceDay.slotNumber,

                weekday,

                titleSnapshot: sourceDay.title,

                isRestDay: sourceDay.isRestDay,

                notesSnapshot: sourceDay.notes,
              });

              const dayExercises =
                sourceExercisesByDay.get(sourceDay.id) ?? [];

              for (const sourceExercise of dayExercises) {
                const exercise = exerciseById.get(
                  sourceExercise.exerciseId,
                );

                if (!exercise) {
                  throw new ConflictException(
                    "Source exercise disappeared during activation.",
                  );
                }

                await tx.orm.public.UserProgramExercise.create({
                  userProgramDayId: userDay.id,

                  sourceProgramExerciseId:
                    sourceExercise.id,

                  exerciseId: sourceExercise.exerciseId,

                  exerciseNameSnapshot: exercise.name,

                  sortOrder: sourceExercise.sortOrder,

                  targetSets: sourceExercise.targetSets,
                  repsMin: sourceExercise.repsMin,
                  repsMax: sourceExercise.repsMax,

                  targetDurationSeconds:
                    sourceExercise.targetDurationSeconds,

                  restSeconds: sourceExercise.restSeconds,

                  notes: sourceExercise.notes,
                });

              }

              // Дни отдыха не создают ScheduledWorkout.
              if (!sourceDay.isRestDay) {
                const scheduledDate = getScheduledDate(
                  dto.startDate,
                  week.weekNumber,
                  weekday,
                );

                await tx.orm.public.ScheduledWorkout.create({
                  assignmentId: assignment.id,

                  userProgramDayId: userDay.id,

                  scheduledDate,

                  status: "PLANNED",

                  completedAt: null,
                });
              }
            }
          }

          return assignment.id;
        },
      );

      return {
        success: true,
        assignment: await this.getAssignmentDetails(
          userId,
          assignmentId,
        ),
      };
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          "Another active program was created concurrently. Reload your assignments.",
        );
      }

      throw error;
    }
  }

  // ===========================================================================
  // PAUSE ASSIGNMENT
  // ===========================================================================

  async pauseAssignment(
    userId: string,
    assignmentId: string,
  ) {
    const assignment = await this.getOwnedAssignment(
      userId,
      assignmentId,
    );

    if (assignment.status !== "ACTIVE") {
      throw new ConflictException(
        "Only an active assignment can be paused.",
      );
    }

    const today = await this.getToday(userId);

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.UserProgramAssignment
        .whereUnique({ id: assignmentId })
        .updateFirst({
          status: "PAUSED",
          pausedAt: new Date(),
        });

      if (!updated) {
        throw new NotFoundException(
          "Assignment not found.",
        );
      }

      await this.cancelFuturePlanned(
        tx,
        assignmentId,
        today,
      );
    });

    return {
      success: true,
      assignment: await this.getAssignmentDetails(
        userId,
        assignmentId,
      ),
    };
  }

  // ===========================================================================
  // RESUME ASSIGNMENT
  // ===========================================================================

  async resumeAssignment(
    userId: string,
    assignmentId: string,
  ) {
    const assignment = await this.getOwnedAssignment(
      userId,
      assignmentId,
    );

    if (assignment.status !== "PAUSED") {
      throw new ConflictException(
        "Only a paused assignment can be resumed.",
      );
    }

    if (!assignment.pausedAt) {
      throw new ConflictException(
        "Paused assignment does not have pausedAt.",
      );
    }

    const timezone = await this.getUserTimezone(userId);

    const now = new Date();

    const today = getDateInTimezone(
      now,
      timezone,
    );

    const pausedLocalDate = getDateInTimezone(
      assignment.pausedAt,
      timezone,
    );

    const pauseDays = Math.max(
      0,
      differenceInCalendarDays(
        pausedLocalDate,
        today,
      ),
    );

    const shiftedStartDate = addCalendarDays(
      assignment.startDate,
      pauseDays,
    );

    try {
      await this.prisma.db.transaction(async (tx) => {
        await this.pauseOtherActiveAssignments(
          tx,
          userId,
          today,
          assignmentId,
        );

        const updated = await tx.orm.public.UserProgramAssignment
          .whereUnique({ id: assignmentId })
          .updateFirst({
            status: "ACTIVE",
            pausedAt: null,
            startDate: shiftedStartDate,
          });

        if (!updated) {
          throw new NotFoundException(
            "Assignment not found.",
          );
        }

        await this.syncFutureSchedule(
          tx,
          assignmentId,
          shiftedStartDate,
          today,
        );
      });

    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          "Another active program exists. Reload your assignments.",
        );
      }

      throw error;
    }

    return {
      success: true,
      assignment: await this.getAssignmentDetails(
        userId,
        assignmentId,
      ),
    };
  }

  // ===========================================================================
  // COMPLETE ASSIGNMENT
  // ===========================================================================

  async completeAssignment(
    userId: string,
    assignmentId: string,
  ) {
    const assignment = await this.getOwnedAssignment(
      userId,
      assignmentId,
    );

    if (assignment.status !== "ACTIVE") {
      throw new ConflictException(
        "Only an active assignment can be completed.",
      );
    }

    const today = await this.getToday(userId);

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.UserProgramAssignment
        .whereUnique({ id: assignmentId })
        .updateFirst({
          status: "COMPLETED",
          completedAt: new Date(),
        });

      if (!updated) {
        throw new NotFoundException(
          "Assignment not found.",
        );
      }

      await this.cancelFuturePlanned(
        tx,
        assignmentId,
        today,
      );
    });

    return {
      success: true,
      assignmentId,
      status: "COMPLETED",
    };
  }

  // ===========================================================================
  // UPDATE REGULAR TRAINING SCHEDULE
  // ===========================================================================

  async updateSchedule(
    userId: string,
    assignmentId: string,
    dto: UpdateScheduleDto,
  ) {
    const assignment = await this.getOwnedAssignment(
      userId,
      assignmentId,
    );

    if (
      assignment.status !== "ACTIVE" &&
      assignment.status !== "PAUSED"
    ) {
      throw new ConflictException(
        "Schedule cannot be changed for this assignment.",
      );
    }

    let selectedWeekdays: Weekday[];

    try {
      selectedWeekdays = normalizeWeekdays(
        dto.trainingWeekdays,
      );
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error
          ? error.message
          : "Invalid weekdays.",
      );
    }

    const allDays = await this.prisma.db.orm.public.UserProgramDay
      .where({ assignmentId })
      .all();

    if (allDays.length === 0) {
      throw new ConflictException(
        "Assignment has no copied program days.",
      );
    }

    const weekNumbers = [
      ...new Set(
        allDays.map((day) => day.weekNumber),
      ),
    ].sort((a, b) => a - b);

    const today = await this.getToday(userId);

    await this.prisma.db.transaction(async (tx) => {
      for (const weekNumber of weekNumbers) {
        const weekDays = allDays
          .filter(
            (day) => day.weekNumber === weekNumber,
          )
          .sort(
            (a, b) => a.slotNumber - b.slotNumber,
          );

        if (weekDays.length !== 7) {
          throw new ConflictException(
            `User program week ${weekNumber} must contain seven days.`,
          );
        }

        const mapping = mapProgramSlotsToWeekdays(
          weekDays.map((day) => ({
            slotNumber: day.slotNumber,
            isRestDay: day.isRestDay,
          })),
          selectedWeekdays,
        );

        await this.updateWeekdayMappingAtomically(
          tx,
          assignmentId,
          weekNumber,
          mapping,
        );
      }

      if (assignment.status === "ACTIVE") {
        await this.syncFutureSchedule(
          tx,
          assignmentId,
          assignment.startDate,
          today,
        );
      }
    });

    return {
      success: true,
      assignment: await this.getAssignmentDetails(
        userId,
        assignmentId,
      ),
    };
  }

  /**
   * Важный момент:
   *
   * UserProgramDay имеет уникальность
   * [assignmentId, weekNumber, weekday].
   *
   * Обычное обновление семи строк по одной
   * может привести к временным нарушениям
   * уникальности при обмене днями.
   *
   * Поэтому используем один параметризованный
   * UPDATE ... CASE на всю неделю.
   */
  private async updateWeekdayMappingAtomically(
    tx: DbExecutor,
    assignmentId: string,
    weekNumber: number,
    mapping: Array<{
      slotNumber: number;
      weekday: Weekday;
    }>,
  ): Promise<void> {
    const weekdayBySlot = new Map(
      mapping.map((item) => [
        item.slotNumber,
        item.weekday,
      ]),
    );

    const weekdays = [1, 2, 3, 4, 5, 6, 7] as const;

    for (const slot of weekdays) {
      if (!weekdayBySlot.has(slot)) {
        throw new ConflictException(
          "Incomplete weekday mapping.",
        );
      }
    }

    const plan = tx.raw.sql`
      UPDATE "user_program_days"
      SET "weekday" = CASE "slot_number"
        WHEN 1 THEN ${weekdayBySlot.get(1)!}
        WHEN 2 THEN ${weekdayBySlot.get(2)!}
        WHEN 3 THEN ${weekdayBySlot.get(3)!}
        WHEN 4 THEN ${weekdayBySlot.get(4)!}
        WHEN 5 THEN ${weekdayBySlot.get(5)!}
        WHEN 6 THEN ${weekdayBySlot.get(6)!}
        WHEN 7 THEN ${weekdayBySlot.get(7)!}
      END
      WHERE "assignment_id" = ${assignmentId}
        AND "week_number" = ${weekNumber}
    `.affectedCount().build();

    const result = await tx.execute(plan);

    if (result.affectedRows !== 7) {
      throw new ConflictException(
        `Could not update all seven days of week ${weekNumber}.`,
      );
    }
  }

  // ===========================================================================
  // CALENDAR
  // ===========================================================================

  async getCalendar(
    userId: string,
    query: CalendarQueryDto,
  ) {
    if (
      !isValidDateOnly(query.from) ||
      !isValidDateOnly(query.to)
    ) {
      throw new BadRequestException(
        "Invalid calendar date range.",
      );
    }

    const range = differenceInCalendarDays(
      query.from,
      query.to,
    );

    if (range < 0) {
      throw new BadRequestException(
        "Calendar 'from' must not be after 'to'.",
      );
    }

    if (range > 92) {
      throw new BadRequestException(
        "Calendar range cannot exceed 93 days.",
      );
    }

    const assignments = await this.prisma.db.orm.public.UserProgramAssignment
      .where({ userId })
      .all();

    if (assignments.length === 0) {
      return {
        from: query.from,
        to: query.to,
        items: [],
        total: 0,
      };
    }

    const assignmentIds = assignments.map(
      (assignment) => assignment.id,
    );

    const scheduled = await this.prisma.db.orm.public.ScheduledWorkout
      .where((item) =>
        item.assignmentId.in(assignmentIds),
      )
      .where((item) =>
        item.scheduledDate.gte(query.from),
      )
      .where((item) =>
        item.scheduledDate.lte(query.to),
      )
      .orderBy((item) =>
        item.scheduledDate.asc(),
      )
      .limit(query.limit)
      .all();

    if (scheduled.length === 0) {
      return {
        from: query.from,
        to: query.to,
        items: [],
        total: 0,
      };
    }

    const dayIds = [
      ...new Set(
        scheduled.map(
          (item) => item.userProgramDayId,
        ),
      ),
    ];

    const days = await this.prisma.db.orm.public.UserProgramDay
      .where((item) =>
        item.id.in(dayIds),
      )
      .all();

    const userExercises = await this.prisma.db.orm.public.UserProgramExercise
      .where((item) =>
        item.userProgramDayId.in(dayIds),
      )
      .orderBy((item) =>
        item.sortOrder.asc(),
      )
      .all();

    const assignmentById = new Map(
      assignments.map((item) => [
        item.id,
        item,
      ]),
    );

    const dayById = new Map(
      days.map((item) => [
        item.id,
        item,
      ]),
    );

    const items = scheduled.map((workout) => {
      const assignment = assignmentById.get(
        workout.assignmentId,
      );

      const day = dayById.get(
        workout.userProgramDayId,
      );

      const exercises = userExercises
        .filter(
          (exercise) =>
            exercise.userProgramDayId === day?.id,
        )
        .map((exercise) => ({
          id: exercise.id,
          name: exercise.exerciseNameSnapshot,
          sortOrder: exercise.sortOrder,

          targetSets: exercise.targetSets,
          repsMin: exercise.repsMin,
          repsMax: exercise.repsMax,

          targetDurationSeconds:
            exercise.targetDurationSeconds,

          restSeconds: exercise.restSeconds,
          notes: exercise.notes,
        }));

      return {
        id: workout.id,

        date: workout.scheduledDate,

        status: workout.status,

        completedAt:
          workout.completedAt?.toISOString() ?? null,

        assignmentId: workout.assignmentId,

        programName:
          assignment?.programNameSnapshot ?? "Программа",

        sourceProgramVersion:
          assignment?.sourceProgramVersion ?? null,

        weekNumber: day?.weekNumber ?? null,

        slotNumber: day?.slotNumber ?? null,

        weekday: day?.weekday ?? null,

        title: day?.titleSnapshot ?? "Тренировка",

        isRestDay: day?.isRestDay ?? false,

        notes: day?.notesSnapshot ?? null,

        exercises,
      };
    });

    return {
      from: query.from,
      to: query.to,
      items,
      total: items.length,
    };
  }

  // ===========================================================================
  // ONE-TIME RESCHEDULE
  // ===========================================================================

  async rescheduleWorkout(
    userId: string,
    scheduledWorkoutId: string,
    dto: RescheduleWorkoutDto,
  ) {
    if (!isValidDateOnly(dto.newDate)) {
      throw new BadRequestException(
        "Invalid target date.",
      );
    }

    const workout = await this.prisma.db.orm.public.ScheduledWorkout
      .whereUnique({ id: scheduledWorkoutId })
      .first();

    if (!workout) {
      throw new NotFoundException(
        "Scheduled workout not found.",
      );
    }

    const existingSession =
      await this.prisma.db.orm.public.WorkoutSession
        .whereUnique({
          scheduledWorkoutId: scheduledWorkoutId,
        })
        .first();

    if (existingSession) {
      throw new ConflictException(
        "A workout with an existing session cannot be rescheduled.",
      );
    }

    const assignment = await this.getOwnedAssignment(
      userId,
      workout.assignmentId,
    );

    if (assignment.status !== "ACTIVE") {
      throw new ConflictException(
        "Only an active program can be rescheduled.",
      );
    }

    if (workout.status !== "PLANNED") {
      throw new ConflictException(
        "Only planned workouts can be rescheduled.",
      );
    }

    const today = await this.getToday(userId);

    if (workout.scheduledDate < today) {
      throw new ConflictException(
        "A past workout cannot be rescheduled.",
      );
    }

    if (dto.newDate < today) {
      throw new BadRequestException(
        "A workout cannot be moved into the past.",
      );
    }

    if (dto.newDate === workout.scheduledDate) {
      return {
        success: true,
        unchanged: true,
        workout,
      };
    }

    const conflictingWorkout = await this.prisma.db.orm.public.ScheduledWorkout
      .where({
        assignmentId: assignment.id,
        scheduledDate: dto.newDate,
      })
      .first();

    if (conflictingWorkout) {
      throw new ConflictException(
        "Another workout already exists on the selected date.",
      );
    }

    try {
      const updated = await this.prisma.db.orm.public.ScheduledWorkout
        .whereUnique({ id: scheduledWorkoutId })
        .updateFirst({
          scheduledDate: dto.newDate,
        });

      if (!updated) {
        throw new NotFoundException(
          "Scheduled workout not found.",
        );
      }

      return {
        success: true,
        workout: updated,
      };
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          "Another workout already exists on the selected date.",
        );
      }

      throw error;
    }
  }

  // ===========================================================================
  // ASSIGNMENT DETAILS
  // ===========================================================================

  async getAssignmentDetails(
    userId: string,
    assignmentId: string,
  ) {
    const assignment = await this.getOwnedAssignment(
      userId,
      assignmentId,
    );

    const days = await this.prisma.db.orm.public.UserProgramDay
      .where({ assignmentId })
      .orderBy((item) =>
        item.weekNumber.asc(),
      )
      .all();

    const dayIds = days.map(
      (day) => day.id,
    );

    const exercises = dayIds.length
      ? await this.prisma.db.orm.public.UserProgramExercise
          .where((item) =>
            item.userProgramDayId.in(dayIds),
          )
          .orderBy((item) =>
            item.sortOrder.asc(),
          )
          .all()
      : [];

    const weeks = [
      ...new Set(
        days.map((day) => day.weekNumber),
      ),
    ].sort((a, b) => a - b);

    const items = weeks.map((weekNumber) => ({
      weekNumber,

      days: days
        .filter(
          (day) => day.weekNumber === weekNumber,
        )
        .sort(
          (a, b) => a.slotNumber - b.slotNumber,
        )
        .map((day) => ({
          id: day.id,

          slotNumber: day.slotNumber,
          weekday: day.weekday,

          title: day.titleSnapshot,
          isRestDay: day.isRestDay,

          notes: day.notesSnapshot,

          exercises: exercises
            .filter(
              (item) => item.userProgramDayId === day.id,
            )
            .map((item) => ({
              id: item.id,

              exerciseId: item.exerciseId,

              name: item.exerciseNameSnapshot,

              sortOrder: item.sortOrder,

              targetSets: item.targetSets,
              repsMin: item.repsMin,
              repsMax: item.repsMax,

              targetDurationSeconds:
                item.targetDurationSeconds,

              restSeconds: item.restSeconds,

              notes: item.notes,
            })),
        })),
    }));

    return {
      id: assignment.id,

      programId: assignment.programId,

      programName: assignment.programNameSnapshot,

      sourceProgramVersion:
        assignment.sourceProgramVersion,

      startDate: assignment.startDate,

      status: assignment.status,

      pausedAt:
        assignment.pausedAt?.toISOString() ?? null,

      completedAt:
        assignment.completedAt?.toISOString() ?? null,

      cancelledAt:
        assignment.cancelledAt?.toISOString() ?? null,

      createdAt: assignment.createdAt.toISOString(),

      updatedAt: assignment.updatedAt.toISOString(),

      weeks: items,
    };
  }

  // ===========================================================================
  // PRIVATE: SOURCE PROGRAM
  // ===========================================================================

  private async loadSourceProgram(
    userId: string,
    programId: string,
  ) {
    const program = await this.prisma.db.orm.public.WorkoutProgram
      .whereUnique({ id: programId })
      .first();

    if (!program) {
      throw new NotFoundException(
        "Program not found.",
      );
    }

    const isPublic =
      program.ownerUserId === null &&
      program.publicationStatus === "PUBLISHED" &&
      (
        program.moderationStatus === "APPROVED" ||
        program.moderationStatus === "NOT_REQUIRED"
      );

    const isPersonal =
      program.ownerUserId === userId &&
      program.publicationStatus !== "ARCHIVED" &&
      program.moderationStatus !== "PENDING";

    if (!isPublic && !isPersonal) {
      throw new NotFoundException(
        "Program is unavailable.",
      );
    }

    if (program.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived program cannot be activated.",
      );
    }

    const weeks = await this.prisma.db.orm.public.ProgramWeek
      .where({ programId })
      .all();

    const weekIds = weeks.map(
      (week) => week.id,
    );

    const days = weekIds.length
      ? await this.prisma.db.orm.public.ProgramDay
          .where((day) =>
            day.programWeekId.in(weekIds),
          )
          .all()
      : [];

    const dayIds = days.map(
      (day) => day.id,
    );

    const exercises = dayIds.length
      ? await this.prisma.db.orm.public.ProgramDayExercise
          .where((item) =>
            item.programDayId.in(dayIds),
          )
          .all()
      : [];

    return {
      ...program,
      weeks,
      days,
      exercises,
    };
  }

  private validateProgramWeeklyStructure(
    weeks: Array<{
      id: string;
      weekNumber: number;
    }>,
    days: Array<{
      id: string;
      programWeekId: string;
      slotNumber: number;
      isRestDay: boolean;
    }>,
    selectedCount: number,
    exercises: Array<{
      id: string;
      programDayId: string;
      sortOrder: number;
    }>,
  ): void {
    if (weeks.length === 0) {
      throw new ConflictException(
        "Program has no weeks.",
      );
    }

    const sortedWeeks = [...weeks].sort(
      (a, b) => a.weekNumber - b.weekNumber,
    );

    let expectedTrainingCount: number | null = null;

    for (
      let index = 0;
      index < sortedWeeks.length;
      index++
    ) {
      const week = sortedWeeks[index];

      if (week.weekNumber !== index + 1) {
        throw new ConflictException(
          "Program weeks must be sequential.",
        );
      }

      const weekDays = days
        .filter(
          (day) => day.programWeekId === week.id,
        )
        .sort(
          (a, b) => a.slotNumber - b.slotNumber,
        );

      if (weekDays.length !== 7) {
        throw new ConflictException(
          `Week ${week.weekNumber} must contain seven slots.`,
        );
      }

      const slotNumbers = new Set(
        weekDays.map((day) => day.slotNumber),
      );

      if (
        slotNumbers.size !== 7 ||
        [1, 2, 3, 4, 5, 6, 7].some(
          (slot) => !slotNumbers.has(slot),
        )
      ) {
        throw new ConflictException(
          `Week ${week.weekNumber} has invalid day slots.`,
        );
      }

      let trainingCount = 0;

      for (const day of weekDays) {
        const dayExercises = exercises.filter(
          (exercise) =>
            exercise.programDayId === day.id,
        );

        if (day.isRestDay && dayExercises.length > 0) {
          throw new ConflictException(
            `Rest day ${day.slotNumber} contains exercises.`,
          );
        }

        if (!day.isRestDay && dayExercises.length === 0) {
          throw new ConflictException(
            `Training day ${day.slotNumber} has no exercises.`,
          );
        }

        if (!day.isRestDay) {
          trainingCount++;
        }

        const sortOrders = new Set(
          dayExercises.map(
            (exercise) => exercise.sortOrder,
          ),
        );

        if (sortOrders.size !== dayExercises.length) {
          throw new ConflictException(
            `Duplicate exercise order in week ${week.weekNumber}.`,
          );
        }
      }

      if (trainingCount === 0) {
        throw new ConflictException(
          `Week ${week.weekNumber} has no training days.`,
        );
      }

      if (expectedTrainingCount === null) {
        expectedTrainingCount = trainingCount;
      } else if (trainingCount !== expectedTrainingCount) {
        throw new ConflictException(
          "All weeks must have the same number of training days.",
        );
      }
    }

    if (selectedCount !== expectedTrainingCount) {
      throw new BadRequestException(
        `Select exactly ${expectedTrainingCount} training weekdays.`,
      );
    }
  }

  // ===========================================================================
  // PRIVATE: PAUSING OTHER ASSIGNMENTS
  // ===========================================================================

  private async pauseOtherActiveAssignments(
    tx: DbExecutor,
    userId: string,
    today: string,
    exceptAssignmentId?: string,
  ): Promise<void> {
    const activeAssignments = await tx.orm.public.UserProgramAssignment
      .where({
        userId,
        status: "ACTIVE",
      })
      .all();

    for (const assignment of activeAssignments) {
      if (assignment.id === exceptAssignmentId) {
        continue;
      }

      await tx.orm.public.UserProgramAssignment
        .whereUnique({ id: assignment.id })
        .updateFirst({
          status: "PAUSED",
          pausedAt: new Date(),
        });

      await this.cancelFuturePlanned(
        tx,
        assignment.id,
        today,
      );
    }
  }

  // ===========================================================================
  // PRIVATE: CANCEL FUTURE PLANNED WORKOUTS
  // ===========================================================================

  private async cancelFuturePlanned(
    tx: DbExecutor,
    assignmentId: string,
    today: string,
  ): Promise<void> {
    const planned = await tx.orm.public.ScheduledWorkout
      .where({
        assignmentId,
        status: "PLANNED",
      })
      .where((item) =>
        item.scheduledDate.gte(today),
      )
      .all();

    for (const workout of planned) {
      const session = await tx.orm.public.WorkoutSession
        .whereUnique({
          scheduledWorkoutId: workout.id,
        })
        .first();

      // Не отменяем занятие, которое уже выполняется.
      if (session?.status === "IN_PROGRESS") {
        continue;
      }

      await tx.orm.public.ScheduledWorkout
        .whereUnique({
          id: workout.id,
        })
        .updateFirst({
          status: "CANCELLED",
        });
    }
  }

  // ===========================================================================
  // PRIVATE: REBUILD FUTURE SCHEDULE
  // ===========================================================================

  private async syncFutureSchedule(
    tx: DbExecutor,
    assignmentId: string,
    startDate: string,
    today: string,
  ): Promise<void> {
    const days = await tx.orm.public.UserProgramDay
      .where({ assignmentId })
      .all();

    const trainingDays = days.filter(
      (day) => !day.isRestDay,
    );

    const desired = trainingDays.map((day) => ({
      userProgramDayId: day.id,

      scheduledDate: getScheduledDate(
        startDate,
        day.weekNumber,
        day.weekday,
      ),
    })).filter(
      (item) => item.scheduledDate >= today,
    );

    const existing = await tx.orm.public.ScheduledWorkout
      .where({ assignmentId })
      .all();

    const existingByDate = new Map(
      existing.map((item) => [
        item.scheduledDate,
        item,
      ]),
    );

    const desiredByDate = new Map(
      desired.map((item) => [
        item.scheduledDate,
        item,
      ]),
    );

    // Убираем из будущего расписания те PLANNED
    // записи, которые больше не нужны.
    for (const workout of existing) {
      if (
        workout.status === "PLANNED" &&
        workout.scheduledDate >= today &&
        !desiredByDate.has(workout.scheduledDate)
      ) {
        await tx.orm.public.ScheduledWorkout
          .whereUnique({ id: workout.id })
          .updateFirst({
            status: "CANCELLED",
          });
      }
    }

    // Создаём недостающие записи, а отменённые
    // восстанавливаем только если они снова нужны.
    for (const target of desired) {
      const current = existingByDate.get(
        target.scheduledDate,
      );

      if (!current) {
        await tx.orm.public.ScheduledWorkout.create({
          assignmentId,

          userProgramDayId: target.userProgramDayId,

          scheduledDate: target.scheduledDate,

          status: "PLANNED",

          completedAt: null,
        });

        continue;
      }

      if (current.status === "CANCELLED") {
        const existingSession =
          await tx.orm.public.WorkoutSession
            .whereUnique({
              scheduledWorkoutId: current.id,
            })
            .first();

        if (existingSession) {
          // Не восстанавливаем занятие,
          // если по нему уже есть фактическая сессия.
          continue;
        }

        await tx.orm.public.ScheduledWorkout
          .whereUnique({ id: current.id })
          .updateFirst({
            userProgramDayId: target.userProgramDayId,
            status: "PLANNED",
          });

        continue;
      }

      if (
        current.status === "PLANNED" &&
        current.userProgramDayId !== target.userProgramDayId
      ) {
        const existingSession =
          await tx.orm.public.WorkoutSession
            .whereUnique({
              scheduledWorkoutId: current.id,
            })
            .first();

          if (
            existingSession?.status === "IN_PROGRESS"
          ) {
            continue;
          }

          if (existingSession) {
            continue;
          }

          await tx.orm.public.ScheduledWorkout
            .whereUnique({ id: current.id })
            .updateFirst({
              userProgramDayId: target.userProgramDayId,
            });
        }

      // COMPLETED и SKIPPED намеренно остаются
      // без изменений.
    }
  }

  // ===========================================================================
  // PRIVATE: ASSIGNMENT OWNERSHIP
  // ===========================================================================

  private async getOwnedAssignment(
    userId: string,
    assignmentId: string,
  ) {
    const assignment = await this.prisma.db.orm.public.UserProgramAssignment
      .whereUnique({ id: assignmentId })
      .first();

    if (!assignment || assignment.userId !== userId) {
      throw new NotFoundException(
        "Program assignment not found.",
      );
    }

    return assignment;
  }

  // ===========================================================================
  // PRIVATE: UNIQUE INDEX ERROR
  // ===========================================================================

  private isUniqueViolation(
    error: unknown,
  ): boolean {
    if (
      typeof error !== "object" ||
      error === null
    ) {
      return false;
    }

    const candidate = error as {
      sqlState?: string;
      code?: string;
      cause?: {
        sqlState?: string;
        code?: string;
      };
    };

    return (
      candidate.sqlState === "23505" ||
      candidate.code === "23505" ||
      candidate.cause?.sqlState === "23505" ||
      candidate.cause?.code === "23505"
    );
  }
}