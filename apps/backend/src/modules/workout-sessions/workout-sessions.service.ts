import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type {
  UpdateWorkoutSetDto,
} from "./dto/update-workout-set.dto.js";

import type {
  UpdateWorkoutSessionDto,
} from "./dto/update-workout-session.dto.js";

import type {
  WorkoutHistoryQueryDto,
} from "./dto/workout-history-query.dto.js";

import type {
  UpdatePersonalDayDto,
} from "./dto/update-personal-day.dto.js";

import type {
  UpdatePersonalExercisesDto,
} from "./dto/update-personal-exercises.dto.js";

import {
  canCompleteWorkout,
  hasActualMeasurement,
} from "./workout-session.rules.js";

type DbExecutor = Pick<
  PrismaService["db"],
  "orm"
>;

@Injectable()
export class WorkoutSessionsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ===========================================================================
  // 1. START WORKOUT
  // ===========================================================================

  async startWorkout(
    userId: string,
    scheduledWorkoutId: string,
  ) {
    let sessionId: string;

    try {
      sessionId = await this.prisma.db.transaction(
        async (tx) => {
          const scheduledWorkout =
            await tx.orm.public.ScheduledWorkout
              .whereUnique({
                id: scheduledWorkoutId,
              })
              .first();

          if (!scheduledWorkout) {
            throw new NotFoundException(
              "Scheduled workout not found.",
            );
          }

          const assignment =
            await tx.orm.public.UserProgramAssignment
              .whereUnique({
                id: scheduledWorkout.assignmentId,
              })
              .first();

          if (
            !assignment ||
            assignment.userId !== userId
          ) {
            throw new NotFoundException(
              "Scheduled workout not found.",
            );
          }

          if (assignment.status !== "ACTIVE") {
            throw new ConflictException(
              "Only workouts from an active program can be started.",
            );
          }

          const existingSession =
            await tx.orm.public.WorkoutSession
              .whereUnique({
                scheduledWorkoutId,
              })
              .first();

          if (existingSession) {
            if (
              existingSession.userId !== userId
            ) {
              throw new NotFoundException(
                "Workout session not found.",
              );
            }

            if (
              existingSession.status === "IN_PROGRESS"
            ) {
              // Повторное нажатие «Начать»
              // возвращает существующую сессию.
              return existingSession.id;
            }

            throw new ConflictException(
              "This scheduled workout already has a finished session.",
            );
          }

          if (
            scheduledWorkout.status !== "PLANNED"
          ) {
            throw new ConflictException(
              "Only planned workouts can be started.",
            );
          }

          const programDay =
            await tx.orm.public.UserProgramDay
              .whereUnique({
                id: scheduledWorkout.userProgramDayId,
              })
              .first();

          if (
            !programDay ||
            programDay.assignmentId !== assignment.id
          ) {
            throw new ConflictException(
              "Workout day does not belong to this assignment.",
            );
          }

          if (programDay.isRestDay) {
            throw new ConflictException(
              "A rest day cannot be started as a workout.",
            );
          }

          const plannedExercises =
            await tx.orm.public.UserProgramExercise
              .where({
                userProgramDayId: programDay.id,
              })
              .orderBy(
                (item) => item.sortOrder.asc(),
              )
              .all();

          if (plannedExercises.length === 0) {
            throw new ConflictException(
              "The workout has no exercises.",
            );
          }

          // Создаём независимую сессию.
          const session =
            await tx.orm.public.WorkoutSession.create({
              userId,
              scheduledWorkoutId,

              status: "IN_PROGRESS",

              notes: null,
            });

          for (
            const plannedExercise of plannedExercises
          ) {
            const sessionExercise =
              await tx.orm.public.WorkoutSessionExercise.create({
                workoutSessionId: session.id,

                exerciseId:
                  plannedExercise.exerciseId,

                userProgramExerciseId:
                  plannedExercise.id,

                exerciseNameSnapshot:
                  plannedExercise.exerciseNameSnapshot,

                sortOrder:
                  plannedExercise.sortOrder,

                plannedSets:
                  plannedExercise.targetSets,

                plannedRepsMin:
                  plannedExercise.repsMin,

                plannedRepsMax:
                  plannedExercise.repsMax,

                plannedRestSeconds:
                  plannedExercise.restSeconds,

                notes:
                  plannedExercise.notes,
              });

            // Если подходы не заданы, создаём один
            // подход для упражнения на время.
            const setCount = Math.max(
              1,
              plannedExercise.targetSets ?? 1,
            );

            for (
              let setNumber = 1;
              setNumber <= setCount;
              setNumber++
            ) {
              await tx.orm.public.WorkoutSet.create({
                sessionExerciseId:
                  sessionExercise.id,

                setNumber,

                plannedReps:
                  plannedExercise.repsMin ?? null,

                completedReps: null,

                weightKg: null,

                durationSeconds: null,

                isCompleted: false,
              });
            }
          }

          return session.id;
        },
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          "Workout session was created concurrently. Reload the workout.",
        );
      }

      throw error;
    }

    return {
      success: true,
      session: await this.getSession(
        userId,
        sessionId,
      ),
    };
  }

  // ===========================================================================
  // 2. GET SESSION
  // ===========================================================================

  async getSession(
    userId: string,
    sessionId: string,
  ) {
    const session = await this.getOwnedSession(
      userId,
      sessionId,
    );

    return this.buildSessionDetails(
      this.prisma.db,
      session,
    );
  }

  private async buildSessionDetails(
    executor: DbExecutor,
    session: {
      id: string;
      userId: string;
      scheduledWorkoutId: string | null;
      status: string;
      startedAt: Date;
      completedAt: Date | null;
      notes: string | null;
    },
  ) {
    const exercises =
      await executor.orm.public.WorkoutSessionExercise
        .where({
          workoutSessionId: session.id,
        })
        .orderBy(
          (item) => item.sortOrder.asc(),
        )
        .all();

    const exerciseIds = exercises.map(
      (exercise) => exercise.id,
    );

    const setRows = exerciseIds.length
      ? await executor.orm.public.WorkoutSet
          .where((item) =>
            item.sessionExerciseId.in(exerciseIds),
          )
          .orderBy(
            (item) => item.setNumber.asc(),
          )
          .all()
      : [];

    const personalExerciseIds = [
      ...new Set(
        exercises
          .map(
            (exercise) =>
              exercise.userProgramExerciseId,
          )
          .filter(
            (id): id is string => id !== null,
          ),
      ),
    ];

    const personalExercises =
      personalExerciseIds.length
        ? await executor.orm.public.UserProgramExercise
            .where((item) =>
              item.id.in(personalExerciseIds),
            )
            .all()
        : [];

    const personalExerciseById = new Map(
      personalExercises.map((item) => [
        item.id,
        item,
      ]),
    );

    return {
      id: session.id,

      userId: session.userId,

      scheduledWorkoutId:
        session.scheduledWorkoutId,

      status: session.status,

      startedAt:
        session.startedAt.toISOString(),

      completedAt:
        session.completedAt?.toISOString() ?? null,

      notes: session.notes,

      durationSeconds: session.completedAt
        ? Math.max(
            0,
            Math.floor(
              (
                session.completedAt.getTime() -
                session.startedAt.getTime()
              ) / 1000,
            ),
          )
        : null,

      exercises: exercises.map((exercise) => {
        const personalExercise =
          exercise.userProgramExerciseId
            ? personalExerciseById.get(
                exercise.userProgramExerciseId,
              )
            : undefined;

        const sets = setRows
          .filter(
            (set) =>
              set.sessionExerciseId === exercise.id,
          )
          .map((set) => ({
            id: set.id,

            setNumber: set.setNumber,

            plannedReps: set.plannedReps,

            completedReps: set.completedReps,

            // Decimal as string — сохраняем точность.
            weightKg:
              set.weightKg?.toString() ?? null,

            durationSeconds:
              set.durationSeconds,

            isCompleted: set.isCompleted,
          }));

        return {
          id: exercise.id,

          exerciseId: exercise.exerciseId,

          userProgramExerciseId:
            exercise.userProgramExerciseId,

          name: exercise.exerciseNameSnapshot,

          sortOrder: exercise.sortOrder,

          plannedSets: exercise.plannedSets,

          plannedRepsMin: exercise.plannedRepsMin,

          plannedRepsMax: exercise.plannedRepsMax,

          plannedRestSeconds:
            exercise.plannedRestSeconds,

          plannedDurationSeconds:
            personalExercise?.targetDurationSeconds ?? null,

          notes: exercise.notes,

          sets,
        };
      }),
    };
  }

  // ===========================================================================
  // 3. UPDATE SET
  // ===========================================================================

  async updateSet(
    userId: string,
    sessionId: string,
    setId: string,
    dto: UpdateWorkoutSetDto,
  ) {
    const session = await this.getOwnedSession(
      userId,
      sessionId,
    );

    this.assertSessionEditable(session);

    const set = await this.prisma.db.orm.public.WorkoutSet
      .whereUnique({ id: setId })
      .first();

    if (!set) {
      throw new NotFoundException(
        "Workout set not found.",
      );
    }

    const exercise =
      await this.prisma.db.orm.public.WorkoutSessionExercise
        .whereUnique({
          id: set.sessionExerciseId,
        })
        .first();

    if (
      !exercise ||
      exercise.workoutSessionId !== sessionId
    ) {
      throw new NotFoundException(
        "Workout set not found.",
      );
    }

    const patch: Record<string, unknown> = {};

    if (
      Object.prototype.hasOwnProperty.call(
        dto,
        "completedReps",
      )
    ) {
      patch.completedReps =
        dto.completedReps ?? null;
    }

    if (
      Object.prototype.hasOwnProperty.call(
        dto,
        "weightKg",
      )
    ) {
      patch.weightKg = dto.weightKg ?? null;
    }

    if (
      Object.prototype.hasOwnProperty.call(
        dto,
        "durationSeconds",
      )
    ) {
      patch.durationSeconds =
        dto.durationSeconds ?? null;
    }

    if (
      Object.prototype.hasOwnProperty.call(
        dto,
        "isCompleted",
      )
    ) {
      patch.isCompleted =
        dto.isCompleted;
    }

    const nextCompletedReps: number | null =
      Object.prototype.hasOwnProperty.call(
        dto,
        "completedReps",
      )
        ? dto.completedReps ?? null
        : set.completedReps;

    const nextDuration: number | null =
      Object.prototype.hasOwnProperty.call(
        dto,
        "durationSeconds",
      )
        ? dto.durationSeconds ?? null
        : set.durationSeconds;

    const nextIsCompleted =
      Object.prototype.hasOwnProperty.call(
        dto,
        "isCompleted",
      )
        ? dto.isCompleted
        : set.isCompleted;

    if (
      nextIsCompleted &&
      !hasActualMeasurement(
        nextCompletedReps,
        nextDuration,
      )
    ) {
      throw new BadRequestException(
        "A completed set must contain repetitions or duration.",
      );
    }

    if (Object.keys(patch).length === 0) {
      throw new BadRequestException(
        "No set fields were provided.",
      );
    }

    const updated =
      await this.prisma.db.orm.public.WorkoutSet
        .whereUnique({ id: setId })
        .updateFirst(patch);

    if (!updated) {
      throw new NotFoundException(
        "Workout set not found.",
      );
    }

    return {
      success: true,
      set: {
        ...updated,
        weightKg:
          updated.weightKg?.toString() ?? null,
      },
    };
  }

  // ===========================================================================
  // 4. ADD SET
  // ===========================================================================

  async addSet(
    userId: string,
    sessionId: string,
    exerciseId: string,
  ) {
    const session = await this.getOwnedSession(
      userId,
      sessionId,
    );

    this.assertSessionEditable(session);

    const exercise =
      await this.prisma.db.orm.public.WorkoutSessionExercise
        .whereUnique({
          id: exerciseId,
        })
        .first();

    if (
      !exercise ||
      exercise.workoutSessionId !== sessionId
    ) {
      throw new NotFoundException(
        "Session exercise not found.",
      );
    }

    const existingSets =
      await this.prisma.db.orm.public.WorkoutSet
        .where({
          sessionExerciseId: exercise.id,
        })
        .all();

    if (existingSets.length >= 50) {
      throw new ConflictException(
        "Maximum number of sets reached.",
      );
    }

    const nextSetNumber =
      existingSets.reduce(
        (maximum, item) =>
          Math.max(maximum, item.setNumber),
        0,
      ) + 1;

    const created =
      await this.prisma.db.orm.public.WorkoutSet.create({
        sessionExerciseId: exercise.id,

        setNumber: nextSetNumber,

        plannedReps:
          exercise.plannedRepsMin,

        completedReps: null,

        weightKg: null,

        durationSeconds: null,

        isCompleted: false,
      });

    return {
      success: true,
      set: {
        ...created,
        weightKg:
          created.weightKg?.toString() ?? null,
      },
    };
  }

  // ===========================================================================
  // 5. UPDATE SESSION NOTES
  // ===========================================================================

  async updateSession(
    userId: string,
    sessionId: string,
    dto: UpdateWorkoutSessionDto,
  ) {
    const session = await this.getOwnedSession(
      userId,
      sessionId,
    );

    this.assertSessionEditable(session);

    const updated =
      await this.prisma.db.orm.public.WorkoutSession
        .whereUnique({ id: sessionId })
        .updateFirst({
          notes: dto.notes ?? null,
        });

    if (!updated) {
      throw new NotFoundException(
        "Workout session not found.",
      );
    }

    return {
      success: true,
      notes: updated.notes,
    };
  }

  // ===========================================================================
  // 6. COMPLETE SESSION
  // ===========================================================================

  async completeSession(
    userId: string,
    sessionId: string,
  ) {
    await this.prisma.db.transaction(async (tx) => {
      const session =
        await tx.orm.public.WorkoutSession
          .whereUnique({ id: sessionId })
          .first();

      if (
        !session ||
        session.userId !== userId
      ) {
        throw new NotFoundException(
          "Workout session not found.",
        );
      }

      if (session.status !== "IN_PROGRESS") {
        throw new ConflictException(
          "Only an in-progress session can be completed.",
        );
      }

      const exercises =
        await tx.orm.public.WorkoutSessionExercise
          .where({
            workoutSessionId: sessionId,
          })
          .all();

      const exerciseIds = exercises.map(
        (item) => item.id,
      );

      const sets = exerciseIds.length
        ? await tx.orm.public.WorkoutSet
            .where((item) =>
              item.sessionExerciseId.in(exerciseIds),
            )
            .all()
        : [];

      const completedSets = sets.filter(
        (set) => set.isCompleted,
      );

      if (
        !canCompleteWorkout(
          completedSets.length,
        )
      ) {
        throw new BadRequestException(
          "Complete at least one set before finishing the workout.",
        );
      }

      const completedAt = new Date();

      // Завершаем сессию.
      const updatedSession =
        await tx.orm.public.WorkoutSession
          .whereUnique({ id: sessionId })
          .updateFirst({
            status: "COMPLETED",
            completedAt,
          });

      if (!updatedSession) {
        throw new NotFoundException(
          "Workout session not found.",
        );
      }

      // В той же транзакции закрываем календарную запись.
      if (session.scheduledWorkoutId) {
        const scheduled =
          await tx.orm.public.ScheduledWorkout
            .whereUnique({
              id: session.scheduledWorkoutId,
            })
            .first();

        if (!scheduled) {
          throw new ConflictException(
            "Scheduled workout no longer exists.",
          );
        }

        if (
          scheduled.status === "SKIPPED"
        ) {
          throw new ConflictException(
            "Skipped workout cannot be completed.",
          );
        }

        const updatedScheduled =
          await tx.orm.public.ScheduledWorkout
            .whereUnique({
              id: session.scheduledWorkoutId,
            })
            .updateFirst({
              status: "COMPLETED",
              completedAt,
            });

        if (!updatedScheduled) {
          throw new ConflictException(
            "Could not complete scheduled workout.",
          );
        }
      }
    });

    return {
      success: true,
      session: await this.getSession(
        userId,
        sessionId,
      ),
    };
  }

  // ===========================================================================
  // 7. CANCEL / INTERRUPT SESSION
  // ===========================================================================

  async cancelSession(
    userId: string,
    sessionId: string,
  ) {
    await this.prisma.db.transaction(async (tx) => {
      const session =
        await tx.orm.public.WorkoutSession
          .whereUnique({ id: sessionId })
          .first();

      if (
        !session ||
        session.userId !== userId
      ) {
        throw new NotFoundException(
          "Workout session not found.",
        );
      }

      if (session.status !== "IN_PROGRESS") {
        throw new ConflictException(
          "Only an in-progress session can be interrupted.",
        );
      }

      await tx.orm.public.WorkoutSession
        .whereUnique({ id: sessionId })
        .updateFirst({
          status: "CANCELLED",
        });

      if (session.scheduledWorkoutId) {
        const scheduled =
          await tx.orm.public.ScheduledWorkout
            .whereUnique({
              id: session.scheduledWorkoutId,
            })
            .first();

        if (
          scheduled &&
          scheduled.status === "PLANNED"
        ) {
          await tx.orm.public.ScheduledWorkout
            .whereUnique({
              id: scheduled.id,
            })
            .updateFirst({
              status: "SKIPPED",
            });
        }
      }
    });

    return {
      success: true,
      session: await this.getSession(
        userId,
        sessionId,
      ),
    };
  }

  // ===========================================================================
  // 8. SKIP A SCHEDULED WORKOUT WITHOUT STARTING IT
  // ===========================================================================

  async skipScheduledWorkout(
    userId: string,
    scheduledWorkoutId: string,
  ) {
    const scheduled =
      await this.prisma.db.orm.public.ScheduledWorkout
        .whereUnique({
          id: scheduledWorkoutId,
        })
        .first();

    if (!scheduled) {
      throw new NotFoundException(
        "Scheduled workout not found.",
      );
    }

    const assignment =
      await this.prisma.db.orm.public.UserProgramAssignment
        .whereUnique({
          id: scheduled.assignmentId,
        })
        .first();

    if (
      !assignment ||
      assignment.userId !== userId
    ) {
      throw new NotFoundException(
        "Scheduled workout not found.",
      );
    }

    if (scheduled.status !== "PLANNED") {
      throw new ConflictException(
        "Only planned workouts can be skipped.",
      );
    }

    const session =
      await this.prisma.db.orm.public.WorkoutSession
        .whereUnique({
          scheduledWorkoutId,
        })
        .first();

    if (session) {
      throw new ConflictException(
        "A workout with an existing session cannot be skipped directly. Interrupt the session instead.",
      );
    }

    const updated =
      await this.prisma.db.orm.public.ScheduledWorkout
        .whereUnique({
          id: scheduledWorkoutId,
        })
        .updateFirst({
          status: "SKIPPED",
        });

    return {
      success: true,
      scheduledWorkout: updated,
    };
  }

  // ===========================================================================
  // 9. WORKOUT HISTORY
  // ===========================================================================

  async getHistory(
    userId: string,
    query: WorkoutHistoryQueryDto,
  ) {
    const sessions =
      await this.prisma.db.orm.public.WorkoutSession
        .where({ userId })
        .orderBy(
          (item) => item.startedAt.desc(),
        )
        .limit(query.limit)
        .all();

    if (sessions.length === 0) {
      return {
        items: [],
        total: 0,
      };
    }

    const sessionIds = sessions.map(
      (session) => session.id,
    );

    const exercises =
      await this.prisma.db.orm.public.WorkoutSessionExercise
        .where((item) =>
          item.workoutSessionId.in(sessionIds),
        )
        .all();

    const exerciseIds = exercises.map(
      (item) => item.id,
    );

    const sets = exerciseIds.length
      ? await this.prisma.db.orm.public.WorkoutSet
          .where((item) =>
            item.sessionExerciseId.in(exerciseIds),
          )
          .all()
      : [];

    const items = sessions.map((session) => {
      const sessionExercises = exercises.filter(
        (item) =>
          item.workoutSessionId === session.id,
      );

      const sessionExerciseIds =
        sessionExercises.map((item) => item.id);

      const sessionSets = sets.filter(
        (item) =>
          sessionExerciseIds.includes(
            item.sessionExerciseId,
          ),
      );

      return {
        id: session.id,

        scheduledWorkoutId:
          session.scheduledWorkoutId,

        status: session.status,

        startedAt:
          session.startedAt.toISOString(),

        completedAt:
          session.completedAt?.toISOString() ?? null,

        durationSeconds: session.completedAt
          ? Math.max(
              0,
              Math.floor(
                (
                  session.completedAt.getTime() -
                  session.startedAt.getTime()
                ) / 1000,
              ),
            )
          : null,

        notes: session.notes,

        exerciseCount:
          sessionExercises.length,

        totalSetCount:
          sessionSets.length,

        completedSetCount:
          sessionSets.filter(
            (item) => item.isCompleted,
          ).length,
      };
    });

    return {
      items,
      total: items.length,
    };
  }

  // ===========================================================================
  // 10. PERSONAL PROGRAM DAY EDITING
  // ===========================================================================

  async getPersonalDays(
    userId: string,
    assignmentId: string,
  ) {
    const assignment =
      await this.prisma.db.orm.public.UserProgramAssignment
        .whereUnique({ id: assignmentId })
        .first();

    if (
      !assignment ||
      assignment.userId !== userId
    ) {
      throw new NotFoundException(
        "Program assignment not found.",
      );
    }

    const days =
      await this.prisma.db.orm.public.UserProgramDay
        .where({ assignmentId })
        .orderBy(
          (item) => item.weekNumber.asc(),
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
          .orderBy(
            (item) => item.sortOrder.asc(),
          )
          .all()
      : [];

    const weeks = [
      ...new Set(
        days.map((day) => day.weekNumber),
      ),
    ].sort((a, b) => a - b);

    return {
      assignmentId,
      programName: assignment.programNameSnapshot,
      status: assignment.status,

      weeks: weeks.map((weekNumber) => ({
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
                (item) =>
                  item.userProgramDayId === day.id,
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
      })),
    };
  }

  async updatePersonalDay(
    userId: string,
    assignmentId: string,
    dayId: string,
    dto: UpdatePersonalDayDto,
  ) {
    const day = await this.getEditablePersonalDay(
      userId,
      assignmentId,
      dayId,
    );

    const patch: Record<string, unknown> = {};

    if (dto.title !== undefined) {
      patch.titleSnapshot = dto.title.trim();
    }

    if (
      Object.prototype.hasOwnProperty.call(
        dto,
        "notes",
      )
    ) {
      patch.notesSnapshot =
        dto.notes ?? null;
    }

    if (Object.keys(patch).length === 0) {
      throw new BadRequestException(
        "No day fields were provided.",
      );
    }

    const updated =
      await this.prisma.db.orm.public.UserProgramDay
        .whereUnique({ id: day.id })
        .updateFirst(patch);

    return {
      success: true,
      day: updated,
    };
  }

  async replacePersonalExercises(
    userId: string,
    assignmentId: string,
    dayId: string,
    dto: UpdatePersonalExercisesDto,
  ) {
    const day = await this.getEditablePersonalDay(
      userId,
      assignmentId,
      dayId,
    );

    if (day.isRestDay) {
      throw new ConflictException(
        "Exercises cannot be added to a rest day.",
      );
    }

    const sortOrders = new Set(
      dto.exercises.map(
        (item) => item.sortOrder,
      ),
    );

    if (sortOrders.size !== dto.exercises.length) {
      throw new BadRequestException(
        "Exercise sortOrder values must be unique.",
      );
    }

    const exerciseIds = [
      ...new Set(
        dto.exercises.map(
          (item) => item.exerciseId,
        ),
      ),
    ];

    if (exerciseIds.length !== dto.exercises.length) {
      throw new BadRequestException(
        "The same exercise cannot be added multiple times to one day.",
      );
    }

    for (const exercise of dto.exercises) {
      const hasRepsMin =
        exercise.repsMin != null;

      const hasRepsMax =
        exercise.repsMax != null;

      if (hasRepsMin !== hasRepsMax) {
        throw new BadRequestException(
          "Both repsMin and repsMax must be provided together.",
        );
      }

      if (
        hasRepsMin &&
        hasRepsMax &&
        exercise.repsMin! > exercise.repsMax!
      ) {
        throw new BadRequestException(
          "repsMin cannot exceed repsMax.",
        );
      }

      const strengthTarget =
        exercise.targetSets != null &&
        exercise.targetSets > 0 &&
        hasRepsMin &&
        hasRepsMax;

      const timedTarget =
        exercise.targetDurationSeconds != null &&
        exercise.targetDurationSeconds > 0;

      if (!strengthTarget && !timedTarget) {
        throw new BadRequestException(
          "Each exercise must have sets with repetitions or a target duration.",
        );
      }
    }

    const catalogExercises =
      await this.prisma.db.orm.public.Exercise
        .where((item) =>
          item.id.in(exerciseIds),
        )
        .all();

    const exerciseById = new Map(
      catalogExercises.map((item) => [
        item.id,
        item,
      ]),
    );

    for (const exerciseId of exerciseIds) {
      const catalogExercise =
        exerciseById.get(exerciseId);

      if (
        !catalogExercise ||
        catalogExercise.ownerUserId !== null ||
        catalogExercise.publicationStatus !== "PUBLISHED" ||
        !(
          catalogExercise.moderationStatus === "APPROVED" ||
          catalogExercise.moderationStatus === "NOT_REQUIRED"
        )
      ) {
        throw new BadRequestException(
          `Exercise ${exerciseId} is not available for personal programs.`,
        );
      }
    }

    await this.prisma.db.transaction(async (tx) => {
      // Удаляем старые элементы пользовательского шаблона.
      // WorkoutSessionExercise.userProgramExerciseId
      // имеет onDelete: SetNull.
      // Исторические snapshots при этом сохраняются.

      await tx.orm.public.UserProgramExercise
        .where({
          userProgramDayId: dayId,
        })
        .deleteAll();

      const sorted = [...dto.exercises].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      );

      for (const item of sorted) {
        const catalogExercise =
          exerciseById.get(item.exerciseId);

        if (!catalogExercise) {
          throw new NotFoundException(
            "Exercise not found.",
          );
        }

        await tx.orm.public.UserProgramExercise.create({
          userProgramDayId: dayId,

          sourceProgramExerciseId: null,

          exerciseId: catalogExercise.id,

          exerciseNameSnapshot:
            catalogExercise.name,

          sortOrder: item.sortOrder,

          targetSets: item.targetSets ?? null,

          repsMin: item.repsMin ?? null,

          repsMax: item.repsMax ?? null,

          targetDurationSeconds:
            item.targetDurationSeconds ?? null,

          restSeconds: item.restSeconds ?? null,

          notes: item.notes?.trim() || null,
        });
      }
    });

    const updated =
      await this.prisma.db.orm.public.UserProgramExercise
        .where({
          userProgramDayId: dayId,
        })
        .orderBy(
          (item) => item.sortOrder.asc(),
        )
        .all();

    return {
      success: true,
      exercises: updated,
    };
  }

  // ===========================================================================
  // PRIVATE: GET OWNED SESSION
  // ===========================================================================

  private async getOwnedSession(
    userId: string,
    sessionId: string,
    executor: DbExecutor = this.prisma.db,
  ) {
    const session =
      await executor.orm.public.WorkoutSession
        .whereUnique({ id: sessionId })
        .first();

    if (
      !session ||
      session.userId !== userId
    ) {
      throw new NotFoundException(
        "Workout session not found.",
      );
    }

    return session;
  }

  // ===========================================================================
  // PRIVATE: SESSION EDITABILITY
  // ===========================================================================

  private assertSessionEditable(
    session: {
      status: string;
    },
  ): void {
    if (session.status !== "IN_PROGRESS") {
      throw new ConflictException(
        "Only in-progress workout sessions can be edited.",
      );
    }
  }

  // ===========================================================================
  // PRIVATE: PERSONAL PROGRAM DAY
  // ===========================================================================

  private async getEditablePersonalDay(
    userId: string,
    assignmentId: string,
    dayId: string,
  ) {
    const assignment =
      await this.prisma.db.orm.public.UserProgramAssignment
        .whereUnique({ id: assignmentId })
        .first();

    if (
      !assignment ||
      assignment.userId !== userId
    ) {
      throw new NotFoundException(
        "Program assignment not found.",
      );
    }

    if (
      assignment.status !== "ACTIVE" &&
      assignment.status !== "PAUSED"
    ) {
      throw new ConflictException(
        "This program can no longer be edited.",
      );
    }

    const day =
      await this.prisma.db.orm.public.UserProgramDay
        .whereUnique({ id: dayId })
        .first();

    if (
      !day ||
      day.assignmentId !== assignmentId
    ) {
      throw new NotFoundException(
        "Program day not found.",
      );
    }

    const scheduledWorkouts =
      await this.prisma.db.orm.public.ScheduledWorkout
        .where({
          userProgramDayId: dayId,
        })
        .all();

    for (const workout of scheduledWorkouts) {
      if (!workout) {
        continue;
      }

      const session =
        await this.prisma.db.orm.public.WorkoutSession
          .whereUnique({
            scheduledWorkoutId: workout.id,
          })
          .first();

      if (
        session?.status === "IN_PROGRESS"
      ) {
        throw new ConflictException(
          "A workout based on this day is currently in progress.",
        );
      }
    }

    return day;
  }

  // ===========================================================================
  // PRIVATE: UNIQUE ERROR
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
      code?: string;
      sqlState?: string;
      cause?: {
        code?: string;
        sqlState?: string;
      };
    };

    return (
      candidate.code === "23505" ||
      candidate.sqlState === "23505" ||
      candidate.code === "P2002" ||
      candidate.cause?.code === "23505" ||
      candidate.cause?.sqlState === "23505" ||
      candidate.cause?.code === "P2002"
    );
  }
}