import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { randomBytes } from "node:crypto";

import { PrismaService } from "../../prisma/prisma.service.js";

import { MediaService } from "../media/media.service.js";

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import {
  AdminProgramDto,
  ProgramContentDto,
  ProgramWeekDto,
} from "./dto/program.dto.js";

import {
  QueryProgramsDto,
} from "./dto/query-programs.dto.js";

import {
  validateProgramStructure,
} from "./program-validation.js";

type PublicationStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

type ModerationStatus =
  | "NOT_REQUIRED"
  | "NOT_SUBMITTED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

type ProgramRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  goalType: ProgramContentDto["goalType"];
  difficulty: ProgramContentDto["difficulty"];
  durationWeeks: number;
  version: number;
  coverMediaId: string | null;
  publicationStatus: PublicationStatus;
  moderationStatus: ModerationStatus;
  ownerUserId: string | null;
  createdById: string;
  updatedById: string | null;
  publishedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type DbExecutor = Pick<PrismaService["db"], "orm">;

@Injectable()
export class ProgramsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
  ) {}

  // ===========================================================================
  // PUBLIC PROGRAM CATALOG
  // ===========================================================================

  async listForUser(
    query: QueryProgramsDto,
  ) {
    const db = this.prisma.db.orm.public;

    const rows = await db.WorkoutProgram
      .where({
        ownerUserId: null,
        publicationStatus: "PUBLISHED",
        ...(query.goalType
          ? { goalType: query.goalType }
          : {}),
        ...(query.difficulty
          ? { difficulty: query.difficulty }
          : {}),
      })
      .orderBy((item) => item.createdAt.desc())
      .limit(100)
      .all();

    let items = await this.attachDetails(
      rows as ProgramRow[],
    );

    if (query.q?.trim()) {
      const search = query.q
        .trim()
        .toLocaleLowerCase("ru");

      items = items.filter((item) =>
        [
          item.name,
          item.description ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(search),
      );
    }

    return {
      items,
      total: items.length,
    };
  }

  async getForUser(
    programId: string,
    userId: string,
  ) {
    const program = await this.getProgramRaw(programId);

    const isOwner =
      program.ownerUserId === userId;

    const isPublic =
      program.ownerUserId === null &&
      program.publicationStatus === "PUBLISHED";

    if (!isOwner && !isPublic) {
      throw new NotFoundException(
        "Program not found.",
      );
    }

    const [view] = await this.attachDetails([
      program,
    ]);

    const history = isOwner
      ? await this.prisma.db.orm.public.ContentModerationEvent
          .where({
            entityType: "WORKOUT_PROGRAM",
            entityId: programId,
          })
          .orderBy((item) => item.createdAt.desc())
          .limit(30)
          .all()
      : [];

    return {
      ...view,
      moderationHistory: history.map((event) => ({
        action: event.action,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        comment: event.comment,
        createdAt: event.createdAt.toISOString(),
      })),
    };
  }

  // ===========================================================================
  // PERSONAL PROGRAMS
  // ===========================================================================

  async listMine(userId: string) {
    const rows = await this.prisma.db.orm.public.WorkoutProgram
      .where({
        ownerUserId: userId,
      })
      .orderBy((item) => item.updatedAt.desc())
      .limit(100)
      .all();

    const items = await this.attachDetails(
      rows as ProgramRow[],
    );

    return {
      items,
      total: items.length,
    };
  }

  async createPersonal(
    userId: string,
    dto: ProgramContentDto,
  ) {
    validateProgramStructure(dto);

    await this.assertExerciseReferences(
      this.prisma.db,
      dto.weeks,
      true,
    );

    await this.assertMediaOwnership(
      this.prisma.db,
      dto.coverMediaId ?? null,
      userId,
    );

    const programId = await this.prisma.db.transaction(
      async (tx) => {
        const created = await tx.orm.public.WorkoutProgram.create({
          name: dto.name.trim(),
          slug: this.makeSlug(dto.name),
          description: dto.description?.trim() || null,

          goalType: dto.goalType,
          difficulty: dto.difficulty,
          durationWeeks: dto.durationWeeks,

          coverMediaId: dto.coverMediaId ?? null,

          publicationStatus: "DRAFT",
          moderationStatus: "NOT_SUBMITTED",

          ownerUserId: userId,
          createdById: userId,
          updatedById: null,

          publishedAt: null,
          archivedAt: null,
        });

        await this.replaceWeeks(
          tx,
          created.id,
          dto.weeks,
        );

        return created.id;
      },
    );

    return this.getForUser(
      programId,
      userId,
    );
  }

  async updatePersonal(
    userId: string,
    programId: string,
    dto: ProgramContentDto,
  ) {
    const current = await this.getOwnedRaw(
      programId,
      userId,
    );

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived program cannot be edited.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Program cannot be edited while moderation is pending.",
      );
    }

    validateProgramStructure(dto);

    await this.assertExerciseReferences(
      this.prisma.db,
      dto.weeks,
      true,
    );

    await this.assertMediaOwnership(
      this.prisma.db,
      dto.coverMediaId ?? null,
      userId,
      current.coverMediaId,
    );

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.WorkoutProgram
        .whereUnique({ id: programId })
        .updateFirst({
          name: dto.name.trim(),
          description: dto.description?.trim() || null,

          goalType: dto.goalType,
          difficulty: dto.difficulty,
          durationWeeks: dto.durationWeeks,

          coverMediaId: dto.coverMediaId ?? null,

          version: current.version + 1,

          moderationStatus:
            current.moderationStatus === "REJECTED"
              ? "NOT_SUBMITTED"
              : current.moderationStatus,

          updatedById: userId,
        });

      if (!updated) {
        throw new NotFoundException(
          "Program not found.",
        );
      }

      await this.replaceWeeks(
        tx,
        programId,
        dto.weeks,
      );

      if (current.moderationStatus === "REJECTED") {
        await tx.orm.public.ContentModerationEvent.create({
          entityType: "WORKOUT_PROGRAM",
          entityId: programId,
          action: "RETURNED_FOR_CHANGES",
          fromStatus: "REJECTED",
          toStatus: "NOT_SUBMITTED",
          actorUserId: userId,
          comment: "Пользователь изменил программу после отклонения.",
        });
      }
    });

    return this.getForUser(
      programId,
      userId,
    );
  }

  async submitPersonal(
    userId: string,
    programId: string,
  ) {
    const current = await this.getOwnedRaw(
      programId,
      userId,
    );

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived program cannot be submitted.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Program is already awaiting moderation.",
      );
    }

    if (
      current.moderationStatus !== "NOT_SUBMITTED" &&
      current.moderationStatus !== "REJECTED"
    ) {
      throw new ConflictException(
        "Program cannot be submitted in its current state.",
      );
    }

    const content = await this.loadProgramContent(
      this.prisma.db,
      current,
    );

    validateProgramStructure(content);

    await this.assertExerciseReferences(
      this.prisma.db,
      content.weeks,
      true,
    );

    const taskId = await this.prisma.db.transaction(
      async (tx) => {
        const updated = await tx.orm.public.WorkoutProgram
          .whereUnique({ id: programId })
          .updateFirst({
            publicationStatus: "DRAFT",
            moderationStatus: "PENDING",
            updatedById: userId,
          });

        if (!updated) {
          throw new NotFoundException(
            "Program not found.",
          );
        }

        await tx.orm.public.ContentModerationEvent.create({
          entityType: "WORKOUT_PROGRAM",
          entityId: programId,
          action: "SUBMITTED",
          fromStatus: current.moderationStatus,
          toStatus: "PENDING",
          actorUserId: userId,
          comment: null,
        });

        const task = await tx.orm.public.AdminTask.create({
          type: "CONTENT_MODERATION",
          entityType: "WORKOUT_PROGRAM",
          entityId: programId,
          title: `Проверить программу: ${current.name}`,
          description: "Пользователь отправил личную программу тренировок на проверку и публикацию.",
          createdById: userId,
        });

        const administrators = await tx.orm.public.User
          .where((user) =>
            user.role.in(["ADMIN", "SUPER_ADMIN"]),
          )
          .select("id", "status")
          .all();

        for (const administrator of administrators) {
          if (administrator.status !== "ACTIVE") {
            continue;
          }

          await tx.orm.public.AdminNotification.create({
            adminId: administrator.id,
            taskId: task.id,
            title: "Новая программа на модерации",
            body: `Пользователь отправил программу «${current.name}» на проверку.`,
          });
        }

        return task.id;
      },
    );

    return {
      success: true,
      programId,
      moderationStatus: "PENDING",
      taskId,
    };
  }

  async archivePersonal(
    userId: string,
    programId: string,
  ) {
    const current = await this.getOwnedRaw(
      programId,
      userId,
    );

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Program cannot be archived while moderation is pending.",
      );
    }

    if (current.publicationStatus === "ARCHIVED") {
      return {
        success: true,
        programId,
        alreadyArchived: true,
      };
    }

    const updated = await this.prisma.db.orm.public.WorkoutProgram
      .whereUnique({ id: programId })
      .updateFirst({
        publicationStatus: "ARCHIVED",
        archivedAt: new Date(),
        updatedById: userId,
      });

    if (!updated) {
      throw new NotFoundException(
        "Program not found.",
      );
    }

    return {
      success: true,
      programId,
      publicationStatus: "ARCHIVED",
    };
  }

  // ===========================================================================
  // ADMIN GLOBAL PROGRAMS
  // ===========================================================================

  async listAdmin(
    query: QueryProgramsDto,
  ) {
    const rows = await this.prisma.db.orm.public.WorkoutProgram
      .where({
        ownerUserId: null,
        ...(query.publicationStatus
          ? { publicationStatus: query.publicationStatus }
          : {}),
        ...(query.goalType
          ? { goalType: query.goalType }
          : {}),
        ...(query.difficulty
          ? { difficulty: query.difficulty }
          : {}),
      })
      .orderBy((item) => item.createdAt.desc())
      .limit(200)
      .all();

    let items = await this.attachDetails(
      rows as ProgramRow[],
    );

    if (query.q?.trim()) {
      const search = query.q
        .trim()
        .toLocaleLowerCase("ru");

      items = items.filter((item) =>
        [
          item.name,
          item.description ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(search),
      );
    }

    return {
      items,
      total: items.length,
    };
  }

  async getAdmin(
    programId: string,
  ) {
    const program = await this.getGlobalRaw(
      programId,
    );

    const [view] = await this.attachDetails([
      program,
    ]);

    return view;
  }

  async createAdmin(
    actor: AuthContext,
    dto: AdminProgramDto,
  ) {
    validateProgramStructure(dto);

    const publicationStatus =
      dto.publicationStatus ?? "DRAFT";

    await this.assertExerciseReferences(
      this.prisma.db,
      dto.weeks,
      publicationStatus === "PUBLISHED",
    );

    await this.assertMediaOwnership(
      this.prisma.db,
      dto.coverMediaId ?? null,
      actor.userId,
    );

    const programId = await this.prisma.db.transaction(
      async (tx) => {
        const created = await tx.orm.public.WorkoutProgram.create({
          name: dto.name.trim(),
          slug: this.makeSlug(dto.name),
          description: dto.description?.trim() || null,

          goalType: dto.goalType,
          difficulty: dto.difficulty,
          durationWeeks: dto.durationWeeks,

          coverMediaId: dto.coverMediaId ?? null,

          publicationStatus,
          moderationStatus: "NOT_REQUIRED",

          ownerUserId: null,
          createdById: actor.userId,
          updatedById: null,

          publishedAt:
            publicationStatus === "PUBLISHED"
              ? new Date()
              : null,

          archivedAt: null,
        });

        await this.replaceWeeks(
          tx,
          created.id,
          dto.weeks,
        );

        await tx.orm.public.AdminAuditLog.create({
          adminId: actor.userId,
          action: "WORKOUT_PROGRAM_CREATED",
          entityType: "WORKOUT_PROGRAM",
          entityId: created.id,
          beforeData: null,
          afterData: {
            name: created.name,
            publicationStatus,
          },
        });

        return created.id;
      },
    );

    return this.getAdmin(programId);
  }

  async updateAdmin(
    actor: AuthContext,
    programId: string,
    dto: AdminProgramDto,
  ) {
    const current = await this.getGlobalRaw(
      programId,
    );

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived program cannot be edited.",
      );
    }

    validateProgramStructure(dto);

    const nextPublicationStatus =
      dto.publicationStatus ?? current.publicationStatus;

    await this.assertExerciseReferences(
      this.prisma.db,
      dto.weeks,
      nextPublicationStatus === "PUBLISHED",
    );

    await this.assertMediaOwnership(
      this.prisma.db,
      dto.coverMediaId ?? null,
      actor.userId,
      current.coverMediaId,
    );

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.WorkoutProgram
        .whereUnique({ id: programId })
        .updateFirst({
          name: dto.name.trim(),
          description: dto.description?.trim() || null,

          goalType: dto.goalType,
          difficulty: dto.difficulty,
          durationWeeks: dto.durationWeeks,

          coverMediaId: dto.coverMediaId ?? null,

          publicationStatus: nextPublicationStatus,

          publishedAt:
            nextPublicationStatus === "PUBLISHED"
              ? current.publishedAt ?? new Date()
              : null,

          version: current.version + 1,
          updatedById: actor.userId,
        });

      if (!updated) {
        throw new NotFoundException(
          "Global program not found.",
        );
      }

      await this.replaceWeeks(
        tx,
        programId,
        dto.weeks,
      );

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "WORKOUT_PROGRAM_UPDATED",
        entityType: "WORKOUT_PROGRAM",
        entityId: programId,
        beforeData: {
          name: current.name,
          publicationStatus: current.publicationStatus,
          version: current.version,
        },
        afterData: {
          name: dto.name,
          publicationStatus: nextPublicationStatus,
          version: current.version + 1,
        },
      });
    });

    return this.getAdmin(programId);
  }

  // ===========================================================================
  // MODERATION VALIDATION
  // ===========================================================================

  /**
   * Метод используется AdminModerationService.
   *
   * Проверяет структуру и все ссылки на упражнения
   * непосредственно внутри транзакции модерации.
   */
  async assertPublishable(
    programId: string,
    executor: DbExecutor = this.prisma.db,
  ): Promise<void> {
    const program = await executor.orm.public.WorkoutProgram
      .whereUnique({ id: programId })
      .first();

    if (!program) {
      throw new ConflictException(
        "Program does not exist.",
      );
    }

    const content = await this.loadProgramContent(
      executor,
      program as ProgramRow,
    );

    validateProgramStructure(
      content,
      "MODERATION",
    );

    await this.assertExerciseReferences(
      executor,
      content.weeks,
      true,
      true,
    );
  }

  // ===========================================================================
  // DEPENDENCIES
  // ===========================================================================

  async getDependencies(programId: string) {
    await this.getGlobalRaw(programId);

    const dependencies = await this.collectDependencies(
      this.prisma.db,
      programId,
    );

    return {
      programId,

      counts: {
        templateExercises:
          dependencies.templateExercises.length,

        userAssignments:
          dependencies.assignments.length,

        userProgramExercises:
          dependencies.userProgramExercises.length,

        scheduledWorkouts:
          dependencies.scheduledWorkouts.length,

        workoutHistory:
          dependencies.sessionExercises.length,
      },

      total: dependencies.total,
    };
  }

  async archiveAdmin(
    actor: AuthContext,
    programId: string,
  ) {
    const current = await this.getGlobalRaw(
      programId,
    );

    if (current.publicationStatus === "ARCHIVED") {
      return {
        success: true,
        programId,
        alreadyArchived: true,
        dependencyCount: 0,
        taskId: null,
      };
    }

    return this.prisma.db.transaction(async (tx) => {
      const dependencies = await this.collectDependencies(
        tx,
        programId,
      );

      let taskId: string | null = null;

      if (dependencies.total > 0) {
        const task = await tx.orm.public.AdminTask.create({
          type: "CONTENT_DEPENDENCY_REVIEW",
          entityType: "WORKOUT_PROGRAM",
          entityId: programId,
          title: `Проверить зависимости программы: ${current.name}`,
          description: "Программа архивирована. Необходимо проверить существующие пользовательские назначения, копии и историю тренировок. Связанные записи не удаляются.",
          createdById: actor.userId,
          dependencySnapshot: {
            templateExercises:
              dependencies.templateExercises.length,

            assignments:
              dependencies.assignments.length,

            userProgramExercises:
              dependencies.userProgramExercises.length,

            scheduledWorkouts:
              dependencies.scheduledWorkouts.length,

            workoutHistory:
              dependencies.sessionExercises.length,
          },
        });

        taskId = task.id;

        for (const link of dependencies.templateExercises.slice(0, 100)) {
          await tx.orm.public.AdminTaskItem.create({
            taskId: task.id,
            referenceType: "PROGRAM_TEMPLATE_EXERCISE",
            referenceId: link.id,
            recommendedAction: "Проверить ссылку на упражнение в архивированной программе.",
          });
        }

        for (const link of dependencies.userProgramExercises.slice(0, 100)) {
          await tx.orm.public.AdminTaskItem.create({
            taskId: task.id,
            referenceType: "USER_PROGRAM_EXERCISE",
            referenceId: link.id,
            recommendedAction: "Не удалять пользовательский снимок упражнения и историю программы.",
          });
        }

        for (const link of dependencies.sessionExercises.slice(0, 100)) {
          await tx.orm.public.AdminTaskItem.create({
            taskId: task.id,
            referenceType: "WORKOUT_SESSION_EXERCISE",
            referenceId: link.id,
            recommendedAction: "Сохранить историю выполненной тренировки.",
          });
        }

        const administrators = await tx.orm.public.User
          .where((user) =>
            user.role.in(["ADMIN", "SUPER_ADMIN"]),
          )
          .select("id", "status")
          .all();

        for (const administrator of administrators) {
          if (administrator.status !== "ACTIVE") {
            continue;
          }

          await tx.orm.public.AdminNotification.create({
            adminId: administrator.id,
            taskId: task.id,
            title: "Архивирована программа с зависимостями",
            body: `Программа «${current.name}» архивирована. Зависимостей: ${dependencies.total}.`,
          });
        }
      }

      const updated = await tx.orm.public.WorkoutProgram
        .whereUnique({ id: programId })
        .updateFirst({
          publicationStatus: "ARCHIVED",
          archivedAt: new Date(),
          updatedById: actor.userId,
        });

      if (!updated) {
        throw new NotFoundException(
          "Global program not found.",
        );
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "WORKOUT_PROGRAM_ARCHIVED",
        entityType: "WORKOUT_PROGRAM",
        entityId: programId,
        beforeData: {
          publicationStatus: current.publicationStatus,
          version: current.version,
        },
        afterData: {
          publicationStatus: "ARCHIVED",
          dependencyCount: dependencies.total,
        },
      });

      return {
        success: true,
        programId,
        publicationStatus: "ARCHIVED",
        dependencyCount: dependencies.total,
        taskId,
      };
    });
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  private async getProgramRaw(
    programId: string,
  ): Promise<ProgramRow> {
    const program = await this.prisma.db.orm.public.WorkoutProgram
      .whereUnique({ id: programId })
      .first();

    if (!program) {
      throw new NotFoundException(
        "Program not found.",
      );
    }

    return program as ProgramRow;
  }

  private async getOwnedRaw(
    programId: string,
    userId: string,
  ): Promise<ProgramRow> {
    const program = await this.getProgramRaw(
      programId,
    );

    if (program.ownerUserId !== userId) {
      throw new NotFoundException(
        "Program not found.",
      );
    }

    return program;
  }

  private async getGlobalRaw(
    programId: string,
  ): Promise<ProgramRow> {
    const program = await this.getProgramRaw(
      programId,
    );

    if (program.ownerUserId !== null) {
      throw new NotFoundException(
        "Global program not found.",
      );
    }

    return program;
  }

  private async assertExerciseReferences(
    executor: DbExecutor,
    weeks: ProgramWeekDto[],
    requirePublished: boolean,
    conflict = false,
  ): Promise<void> {
    const exerciseIds = [
      ...new Set(
        weeks.flatMap((week) =>
          week.days.flatMap((day) =>
            day.exercises.map(
              (exercise) => exercise.exerciseId,
            ),
          ),
        ),
      ),
    ];

    if (exerciseIds.length === 0) {
      return;
    }

    const exercises = await executor.orm.public.Exercise
      .where((item) =>
        item.id.in(exerciseIds),
      )
      .all();

    const exerciseById = new Map(
      exercises.map((exercise) => [
        exercise.id,
        exercise,
      ]),
    );

    for (const exerciseId of exerciseIds) {
      const exercise = exerciseById.get(exerciseId);

      if (!exercise) {
        const message =
          `Program contains unavailable exercise: ${exerciseId}`;

        if (conflict) {
          throw new ConflictException(message);
        }

        throw new BadRequestException(message);
      }

      const isGlobal =
        exercise.ownerUserId === null;

      const isNotArchived =
        exercise.publicationStatus !== "ARCHIVED";

      const isPublishable =
        exercise.publicationStatus === "PUBLISHED" &&
        (
          exercise.moderationStatus === "APPROVED" ||
          exercise.moderationStatus === "NOT_REQUIRED"
        );

      const valid = requirePublished
        ? isGlobal && isPublishable
        : isGlobal && isNotArchived;

      if (!valid) {
        const message =
          `Program contains unavailable exercise: ${exerciseId}`;

        if (conflict) {
          throw new ConflictException(message);
        }

        throw new BadRequestException(message);
      }
    }
  }

  private async assertMediaOwnership(
    executor: DbExecutor,
    mediaAssetId: string | null,
    userId: string,
    allowedExistingId: string | null = null,
  ): Promise<void> {
    if (!mediaAssetId) {
      return;
    }

    const asset = await executor.orm.public.MediaAsset
      .whereUnique({ id: mediaAssetId })
      .first();

    if (
      !asset ||
      (
        asset.uploadedById !== userId &&
        asset.id !== allowedExistingId
      )
    ) {
      throw new BadRequestException(
        "Program cover media is unavailable to this account.",
      );
    }
  }

  private async replaceWeeks(
    executor: DbExecutor,
    programId: string,
    weeks: ProgramWeekDto[],
  ): Promise<void> {
    /**
     * Важно:
     *
     * ProgramWeek -> ProgramDay -> ProgramDayExercise
     * удаляются каскадно.
     *
     * UserProgramDay.sourceProgramDay
     * и UserProgramExercise.sourceProgramExercise
     * используют SetNull.
     *
     * Поэтому пользовательские снимки остаются.
     */

    await executor.orm.public.ProgramWeek
      .where({ programId })
      .deleteAll();

    const sortedWeeks = [...weeks].sort(
      (a, b) => a.weekNumber - b.weekNumber,
    );

    for (const week of sortedWeeks) {
      const createdWeek = await executor.orm.public.ProgramWeek.create({
        programId,
        weekNumber: week.weekNumber,
      });

      const sortedDays = [...week.days].sort(
        (a, b) => a.slotNumber - b.slotNumber,
      );

      for (const day of sortedDays) {
        const createdDay = await executor.orm.public.ProgramDay.create({
          programWeekId: createdWeek.id,

          slotNumber: day.slotNumber,
          title: day.title.trim(),
          isRestDay: day.isRestDay,
          notes: day.notes?.trim() || null,
        });

        const sortedExercises = [
          ...(day.exercises ?? []),
        ].sort(
          (a, b) => a.sortOrder - b.sortOrder,
        );

        for (const exercise of sortedExercises) {
          await executor.orm.public.ProgramDayExercise.create({
            programDayId: createdDay.id,
            exerciseId: exercise.exerciseId,

            sortOrder: exercise.sortOrder,

            targetSets: exercise.targetSets ?? null,
            repsMin: exercise.repsMin ?? null,
            repsMax: exercise.repsMax ?? null,

            targetDurationSeconds:
              exercise.targetDurationSeconds ?? null,

            restSeconds: exercise.restSeconds ?? null,

            notes: exercise.notes?.trim() || null,
          });
        }
      }
    }
  }

  private async loadProgramContent(
    executor: DbExecutor,
    program: ProgramRow,
  ): Promise<ProgramContentDto> {
    const weeks = await executor.orm.public.ProgramWeek
      .where({ programId: program.id })
      .all();

    const weekIds = weeks.map(
      (week) => week.id,
    );

    const days = weekIds.length
      ? await executor.orm.public.ProgramDay
          .where((day) =>
            day.programWeekId.in(weekIds),
          )
          .all()
      : [];

    const dayIds = days.map(
      (day) => day.id,
    );

    const exercises = dayIds.length
      ? await executor.orm.public.ProgramDayExercise
          .where((item) =>
            item.programDayId.in(dayIds),
          )
          .all()
      : [];

    return {
      name: program.name,
      description: program.description,
      goalType: program.goalType,
      difficulty: program.difficulty,
      durationWeeks: program.durationWeeks,
      coverMediaId: program.coverMediaId,

      weeks: weeks
        .sort(
          (a, b) => a.weekNumber - b.weekNumber,
        )
        .map((week) => ({
          weekNumber: week.weekNumber,

          days: days
            .filter(
              (day) => day.programWeekId === week.id,
            )
            .sort(
              (a, b) => a.slotNumber - b.slotNumber,
            )
            .map((day) => ({
              slotNumber: day.slotNumber,
              title: day.title,
              isRestDay: day.isRestDay,
              notes: day.notes,

              exercises: exercises
                .filter(
                  (item) => item.programDayId === day.id,
                )
                .sort(
                  (a, b) => a.sortOrder - b.sortOrder,
                )
                .map((item) => ({
                  exerciseId: item.exerciseId,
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

  private async attachDetails(
    programs: ProgramRow[],
  ) {
    if (programs.length === 0) {
      return [];
    }

    const db = this.prisma.db.orm.public;

    const programIds = programs.map(
      (item) => item.id,
    );

    const weeks = await db.ProgramWeek
      .where((item) =>
        item.programId.in(programIds),
      )
      .all();

    const weekIds = weeks.map(
      (item) => item.id,
    );

    const days = weekIds.length
      ? await db.ProgramDay
          .where((item) =>
            item.programWeekId.in(weekIds),
          )
          .all()
      : [];

    const dayIds = days.map(
      (item) => item.id,
    );

    const links = dayIds.length
      ? await db.ProgramDayExercise
          .where((item) =>
            item.programDayId.in(dayIds),
          )
          .all()
      : [];

    const exerciseIds = [
      ...new Set(
        links.map((item) => item.exerciseId),
      ),
    ];

    const mediaIds = [
      ...new Set(
        programs
          .map((item) => item.coverMediaId)
          .filter(
            (id): id is string => id !== null,
          ),
      ),
    ];

    const [exerciseRows, mediaRows] = await Promise.all([
      exerciseIds.length
        ? db.Exercise
            .where((item) =>
              item.id.in(exerciseIds),
            )
            .all()
        : [],

      mediaIds.length
        ? db.MediaAsset
            .where((item) =>
              item.id.in(mediaIds),
            )
            .all()
        : [],
    ]);

    return programs.map((program) => {
      const cover = mediaRows.find(
        (item) => item.id === program.coverMediaId,
      );

      const programWeeks = weeks
        .filter(
          (item) => item.programId === program.id,
        )
        .sort(
          (a, b) => a.weekNumber - b.weekNumber,
        )
        .map((week) => ({
          id: week.id,
          weekNumber: week.weekNumber,

          days: days
            .filter(
              (day) => day.programWeekId === week.id,
            )
            .sort(
              (a, b) => a.slotNumber - b.slotNumber,
            )
            .map((day) => ({
              id: day.id,
              slotNumber: day.slotNumber,
              title: day.title,
              isRestDay: day.isRestDay,
              notes: day.notes,

              exercises: links
                .filter(
                  (link) => link.programDayId === day.id,
                )
                .sort(
                  (a, b) => a.sortOrder - b.sortOrder,
                )
                .map((link) => {
                  const exercise = exerciseRows.find(
                    (item) => item.id === link.exerciseId,
                  );

                  return {
                    id: link.id,
                    exerciseId: link.exerciseId,
                    sortOrder: link.sortOrder,

                    targetSets: link.targetSets,
                    repsMin: link.repsMin,
                    repsMax: link.repsMax,

                    targetDurationSeconds:
                      link.targetDurationSeconds,

                    restSeconds: link.restSeconds,
                    notes: link.notes,

                    exercise: exercise
                      ? {
                          id: exercise.id,
                          name: exercise.name,
                          description: exercise.description,
                          difficulty: exercise.difficulty,
                          publicationStatus:
                            exercise.publicationStatus,
                        }
                      : null,
                  };
                }),
            })),
        }));

      return {
        id: program.id,
        name: program.name,
        slug: program.slug,
        description: program.description,

        goalType: program.goalType,
        difficulty: program.difficulty,
        durationWeeks: program.durationWeeks,
        version: program.version,

        coverMediaId: program.coverMediaId,

        coverMedia: cover
          ? {
              id: cover.id,
              originalFilename: cover.originalFilename,
              mimeType: cover.mimeType,
              sizeBytes: Number(cover.sizeBytes),
              url: this.mediaService.createSignedUrl(cover.id),
            }
          : null,

        publicationStatus: program.publicationStatus,
        moderationStatus: program.moderationStatus,

        ownerUserId: program.ownerUserId,

        publishedAt:
          program.publishedAt?.toISOString() ?? null,

        archivedAt:
          program.archivedAt?.toISOString() ?? null,

        createdAt: program.createdAt.toISOString(),
        updatedAt: program.updatedAt.toISOString(),

        weeks: programWeeks,
      };
    });
  }

  private async collectDependencies(
    executor: DbExecutor,
    programId: string,
  ) {
    const weeks = await executor.orm.public.ProgramWeek
      .where({ programId })
      .all();

    const weekIds = weeks.map(
      (item) => item.id,
    );

    const days = weekIds.length
      ? await executor.orm.public.ProgramDay
          .where((item) =>
            item.programWeekId.in(weekIds),
          )
          .all()
      : [];

    const dayIds = days.map(
      (item) => item.id,
    );

    const templateExercises = dayIds.length
      ? await executor.orm.public.ProgramDayExercise
          .where((item) =>
            item.programDayId.in(dayIds),
          )
          .all()
      : [];

    const assignments = await executor.orm.public.UserProgramAssignment
      .where({ programId })
      .all();

    const assignmentIds = assignments.map(
      (item) => item.id,
    );

    const userDays = assignmentIds.length
      ? await executor.orm.public.UserProgramDay
          .where((item) =>
            item.assignmentId.in(assignmentIds),
          )
          .all()
      : [];

    const userDayIds = userDays.map(
      (item) => item.id,
    );

    const userProgramExercises = userDayIds.length
      ? await executor.orm.public.UserProgramExercise
          .where((item) =>
            item.userProgramDayId.in(userDayIds),
          )
          .all()
      : [];

    const scheduledWorkouts = assignmentIds.length
      ? await executor.orm.public.ScheduledWorkout
          .where((item) =>
            item.assignmentId.in(assignmentIds),
          )
          .all()
      : [];

    const scheduledWorkoutIds = scheduledWorkouts.map(
      (item) => item.id,
    );

    const sessions = scheduledWorkoutIds.length
      ? await executor.orm.public.WorkoutSession
          .where((item) =>
            item.scheduledWorkoutId.in(scheduledWorkoutIds),
          )
          .all()
      : [];

    const sessionIds = sessions.map(
      (item) => item.id,
    );

    const sessionExercises = sessionIds.length
      ? await executor.orm.public.WorkoutSessionExercise
          .where((item) =>
            item.workoutSessionId.in(sessionIds),
          )
          .all()
      : [];

    const total =
      templateExercises.length +
      assignments.length +
      userProgramExercises.length +
      scheduledWorkouts.length +
      sessionExercises.length;

    return {
      templateExercises,
      assignments,
      userProgramExercises,
      scheduledWorkouts,
      sessionExercises,
      total,
    };
  }

  private makeSlug(name: string): string {
    const readable = name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50);

    const base = readable || "program";

    return `${base}-${randomBytes(5).toString("hex")}`;
  }
}