import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { randomBytes } from "node:crypto";

import { PrismaService } from "../../prisma/prisma.service.js";

import { MediaService } from "../media/media.service.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { CreateExerciseDto } from "./dto/create-exercise.dto.js";
import { UpdateExerciseDto } from "./dto/update-exercise.dto.js";
import { CreateAdminExerciseDto } from "./dto/create-admin-exercise.dto.js";
import { UpdateAdminExerciseDto } from "./dto/update-admin-exercise.dto.js";
import { QueryExercisesDto } from "./dto/query-exercises.dto.js";

type Difficulty =
  | "BEGINNER"
  | "INTERMEDIATE"
  | "ADVANCED";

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

type ExerciseRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  instructions: string | null;
  difficulty: Difficulty;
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

interface AssociationOptions {
  muscleGroupIds: string[];
  primaryMuscleGroupId: string;
  equipmentIds: string[];
  mediaAssetIds: string[];
  replaceMuscleGroups: boolean;
  replaceEquipment: boolean;
  replaceMedia: boolean;
}

@Injectable()
export class ExercisesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
  ) {}

  // ---------------------------------------------------------------------------
  // Dictionaries
  // ---------------------------------------------------------------------------

  async getDictionaries() {
    const db = this.prisma.db.orm.public;

    const [muscleGroups, equipmentItems] =
      await Promise.all([
        db.MuscleGroup
          .orderBy((item) => item.name.asc())
          .all(),

        db.EquipmentItem
          .orderBy((item) => item.name.asc())
          .all(),
      ]);

    return {
      muscleGroups,
      equipmentItems,
    };
  }

  // ---------------------------------------------------------------------------
  // User catalog
  // ---------------------------------------------------------------------------

  async listForUser(
    userId: string,
    query: QueryExercisesDto,
  ) {
    const db = this.prisma.db.orm.public;

    const globalQuery = query.difficulty
      ? db.Exercise.where({
          ownerUserId: null,
          publicationStatus: "PUBLISHED",
          difficulty: query.difficulty,
        })
      : db.Exercise.where({
          ownerUserId: null,
          publicationStatus: "PUBLISHED",
        });

    const personalQuery = query.difficulty
      ? db.Exercise.where({
          ownerUserId: userId,
          difficulty: query.difficulty,
        })
      : db.Exercise.where({
          ownerUserId: userId,
        });

    const [globalExercises, personalExercises] =
      await Promise.all([
        globalQuery
          .orderBy((item) => item.createdAt.desc())
          .limit(200)
          .all(),

        personalQuery
          .orderBy((item) => item.createdAt.desc())
          .limit(200)
          .all(),
      ]);

    let rows: ExerciseRow[] = [
      ...globalExercises,
      ...personalExercises,
    ];

    rows.sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );

    const views = await this.attachDetails(rows);

    let filtered = views;

    if (query.q?.trim()) {
      const search = query.q.trim().toLocaleLowerCase("ru");

      filtered = filtered.filter((item) =>
        [
          item.name,
          item.description ?? "",
          item.instructions ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(search),
      );
    }

    if (query.muscleGroupId) {
      filtered = filtered.filter((item) =>
        item.muscleGroups.some(
          (group) => group.id === query.muscleGroupId,
        ),
      );
    }

    if (query.equipmentId) {
      filtered = filtered.filter((item) =>
        item.equipment.some(
          (equipment) => equipment.id === query.equipmentId,
        ),
      );
    }

    return {
      items: filtered.slice(0, 100),
      total: filtered.length,
    };
  }

  async getForUser(
    exerciseId: string,
    userId: string,
  ) {
    const exercise = await this.prisma.db.orm.public.Exercise
      .whereUnique({ id: exerciseId })
      .first();

    if (!exercise) {
      throw new NotFoundException("Exercise not found.");
    }

    const isOwner = exercise.ownerUserId === userId;

    const isPublic =
      exercise.ownerUserId === null &&
      exercise.publicationStatus === "PUBLISHED";

    if (!isOwner && !isPublic) {
      throw new NotFoundException("Exercise not found.");
    }

    const [view] = await this.attachDetails([
      exercise as ExerciseRow,
    ]);

    const history = isOwner
      ? await this.prisma.db.orm.public.ContentModerationEvent
          .where({
            entityType: "EXERCISE",
            entityId: exerciseId,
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
        createdAt: event.createdAt,
      })),
    };
  }

  // ---------------------------------------------------------------------------
  // User personal exercises
  // ---------------------------------------------------------------------------

  async createPersonal(
    userId: string,
    dto: CreateExerciseDto,
  ) {
    await this.assertCatalogRelations(
      dto.muscleGroupIds,
      dto.primaryMuscleGroupId,
      dto.equipmentIds ?? [],
    );

    await this.assertMediaOwnership(
      dto.mediaAssetIds ?? [],
      userId,
    );

    const exerciseId = await this.prisma.db.transaction(
      async (tx) => {
        const created = await tx.orm.public.Exercise.create({
          name: dto.name.trim(),
          slug: this.makeSlug(dto.name),
          description: dto.description?.trim() || null,
          instructions: dto.instructions?.trim() || null,
          difficulty: dto.difficulty,
          publicationStatus: "DRAFT",
          moderationStatus: "NOT_SUBMITTED",
          ownerUserId: userId,
          createdById: userId,
          updatedById: null,
          publishedAt: null,
          archivedAt: null,
        });

        await this.replaceAssociations(
          tx,
          created.id,
          {
            muscleGroupIds: dto.muscleGroupIds,
            primaryMuscleGroupId: dto.primaryMuscleGroupId,
            equipmentIds: dto.equipmentIds ?? [],
            mediaAssetIds: dto.mediaAssetIds ?? [],
            replaceMuscleGroups: true,
            replaceEquipment: true,
            replaceMedia: true,
          },
        );

        return created.id;
      },
    );

    return this.getForUser(exerciseId, userId);
  }

  async updatePersonal(
    userId: string,
    exerciseId: string,
    dto: UpdateExerciseDto,
  ) {
    const current = await this.getOwnedRaw(
      exerciseId,
      userId,
    );

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived exercise cannot be edited.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Exercise cannot be edited while moderation is pending.",
      );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        "At least one field must be provided.",
      );
    }

    const currentView = await this.getForUser(
      exerciseId,
      userId,
    );

    const muscleGroupIds =
      dto.muscleGroupIds ??
      currentView.muscleGroups.map((item) => item.id);

    const primaryMuscleGroupId =
      dto.primaryMuscleGroupId ??
      currentView.muscleGroups.find((item) => item.isPrimary)?.id ??
      muscleGroupIds[0];

    const equipmentIds =
      dto.equipmentIds ??
      currentView.equipment.map((item) => item.id);

    const mediaAssetIds =
      dto.mediaAssetIds ??
      currentView.media.map((item) => item.id);

    const replaceMuscleGroups =
      dto.muscleGroupIds !== undefined ||
      dto.primaryMuscleGroupId !== undefined;

    if (replaceMuscleGroups) {
      await this.assertCatalogRelations(
        muscleGroupIds,
        primaryMuscleGroupId,
        [],
      );
    }

    if (dto.equipmentIds !== undefined) {
      await this.assertEquipmentIds(equipmentIds);
    }

    if (dto.mediaAssetIds !== undefined) {
      await this.assertMediaOwnership(
        mediaAssetIds,
        userId,
        currentView.media.map((item) => item.id),
      );
    }

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.Exercise
        .whereUnique({ id: exerciseId })
        .updateFirst({
          ...(dto.name !== undefined
            ? { name: dto.name.trim() }
            : {}),

          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),

          ...(dto.instructions !== undefined
            ? { instructions: dto.instructions?.trim() || null }
            : {}),

          ...(dto.difficulty !== undefined
            ? { difficulty: dto.difficulty }
            : {}),

          ...(current.moderationStatus === "REJECTED"
            ? { moderationStatus: "NOT_SUBMITTED" as const }
            : {}),

          updatedById: userId,
        });

      if (!updated) {
        throw new NotFoundException("Exercise not found.");
      }

      if (replaceMuscleGroups) {
        await this.replaceAssociations(
          tx,
          exerciseId,
          {
            muscleGroupIds,
            primaryMuscleGroupId,
            equipmentIds: [],
            mediaAssetIds: [],
            replaceMuscleGroups: true,
            replaceEquipment: false,
            replaceMedia: false,
          },
        );
      }

      if (dto.equipmentIds !== undefined) {
        await this.replaceAssociations(
          tx,
          exerciseId,
          {
            muscleGroupIds: [],
            primaryMuscleGroupId: "",
            equipmentIds,
            mediaAssetIds: [],
            replaceMuscleGroups: false,
            replaceEquipment: true,
            replaceMedia: false,
          },
        );
      }

      if (dto.mediaAssetIds !== undefined) {
        await this.replaceAssociations(
          tx,
          exerciseId,
          {
            muscleGroupIds: [],
            primaryMuscleGroupId: "",
            equipmentIds: [],
            mediaAssetIds,
            replaceMuscleGroups: false,
            replaceEquipment: false,
            replaceMedia: true,
          },
        );
      }

      if (current.moderationStatus === "REJECTED") {
        await tx.orm.public.ContentModerationEvent.create({
          entityType: "EXERCISE",
          entityId: exerciseId,
          action: "RETURNED_FOR_CHANGES",
          fromStatus: "REJECTED",
          toStatus: "NOT_SUBMITTED",
          actorUserId: userId,
          comment: "Пользователь изменил упражнение после отклонения.",
        });
      }
    });

    return this.getForUser(exerciseId, userId);
  }

  async submitPersonal(
    userId: string,
    exerciseId: string,
  ) {
    const current = await this.getOwnedRaw(
      exerciseId,
      userId,
    );

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived exercise cannot be submitted.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Exercise is already awaiting moderation.",
      );
    }

    if (
      current.moderationStatus !== "NOT_SUBMITTED" &&
      current.moderationStatus !== "REJECTED"
    ) {
      throw new ConflictException(
        "Exercise cannot be submitted in its current state.",
      );
    }

    const taskId = await this.prisma.db.transaction(
      async (tx) => {
        const updated = await tx.orm.public.Exercise
          .whereUnique({ id: exerciseId })
          .updateFirst({
            moderationStatus: "PENDING",
            publicationStatus: "DRAFT",
            updatedById: userId,
          });

        if (!updated) {
          throw new NotFoundException("Exercise not found.");
        }

        await tx.orm.public.ContentModerationEvent.create({
          entityType: "EXERCISE",
          entityId: exerciseId,
          action: "SUBMITTED",
          fromStatus: current.moderationStatus,
          toStatus: "PENDING",
          actorUserId: userId,
          comment: null,
        });

        const task = await tx.orm.public.AdminTask.create({
          type: "CONTENT_MODERATION",
          entityType: "EXERCISE",
          entityId: exerciseId,
          title: `Проверить упражнение: ${current.name}`,
          description: "Пользователь отправил личное упражнение на публикацию в общий каталог.",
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
            title: "Новое упражнение на модерации",
            body: `Пользователь отправил упражнение «${current.name}» на проверку.`,
          });
        }

        return task.id;
      },
    );

    return {
      success: true,
      exerciseId,
      moderationStatus: "PENDING",
      taskId,
    };
  }

  async archivePersonal(
    userId: string,
    exerciseId: string,
  ) {
    const current = await this.getOwnedRaw(
      exerciseId,
      userId,
    );

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Exercise cannot be archived while moderation is pending.",
      );
    }

    if (current.publicationStatus === "ARCHIVED") {
      return {
        success: true,
        exerciseId,
        alreadyArchived: true,
      };
    }

    const updated = await this.prisma.db.orm.public.Exercise
      .whereUnique({ id: exerciseId })
      .updateFirst({
        publicationStatus: "ARCHIVED",
        archivedAt: new Date(),
        updatedById: userId,
      });

    if (!updated) {
      throw new NotFoundException("Exercise not found.");
    }

    return {
      success: true,
      exerciseId,
      publicationStatus: "ARCHIVED",
    };
  }

  // ---------------------------------------------------------------------------
  // Admin global catalog
  // ---------------------------------------------------------------------------

  async listAdmin(
    query: QueryExercisesDto,
  ) {
    const db = this.prisma.db.orm.public;

    const rows = query.publicationStatus
      ? await db.Exercise
          .where({
            ownerUserId: null,
            publicationStatus: query.publicationStatus,
          })
          .orderBy((item) => item.createdAt.desc())
          .limit(200)
          .all()
      : await db.Exercise
          .where({ ownerUserId: null })
          .orderBy((item) => item.createdAt.desc())
          .limit(200)
          .all();

    const views = await this.attachDetails(
      rows as ExerciseRow[],
    );

    let filtered = views;

    if (query.q?.trim()) {
      const search = query.q.trim().toLocaleLowerCase("ru");

      filtered = filtered.filter((item) =>
        [
          item.name,
          item.description ?? "",
          item.instructions ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(search),
      );
    }

    if (query.difficulty) {
      filtered = filtered.filter(
        (item) => item.difficulty === query.difficulty,
      );
    }

    return {
      items: filtered,
      total: filtered.length,
    };
  }

  async getAdmin(
    exerciseId: string,
  ) {
    const exercise = await this.prisma.db.orm.public.Exercise
      .whereUnique({ id: exerciseId })
      .first();

    if (!exercise || exercise.ownerUserId !== null) {
      throw new NotFoundException(
        "Global exercise not found.",
      );
    }

    const [view] = await this.attachDetails([
      exercise as ExerciseRow,
    ]);

    return view;
  }

  async createAdmin(
    actor: AuthContext,
    dto: CreateAdminExerciseDto,
  ) {
    await this.assertCatalogRelations(
      dto.muscleGroupIds,
      dto.primaryMuscleGroupId,
      dto.equipmentIds ?? [],
    );

    await this.assertMediaOwnership(
      dto.mediaAssetIds ?? [],
      actor.userId,
    );

    const publicationStatus =
      dto.publicationStatus ?? "DRAFT";

    const exerciseId = await this.prisma.db.transaction(
      async (tx) => {
        const created = await tx.orm.public.Exercise.create({
          name: dto.name.trim(),
          slug: this.makeSlug(dto.name),
          description: dto.description?.trim() || null,
          instructions: dto.instructions?.trim() || null,
          difficulty: dto.difficulty,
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

        await this.replaceAssociations(
          tx,
          created.id,
          {
            muscleGroupIds: dto.muscleGroupIds,
            primaryMuscleGroupId: dto.primaryMuscleGroupId,
            equipmentIds: dto.equipmentIds ?? [],
            mediaAssetIds: dto.mediaAssetIds ?? [],
            replaceMuscleGroups: true,
            replaceEquipment: true,
            replaceMedia: true,
          },
        );

        await tx.orm.public.AdminAuditLog.create({
          adminId: actor.userId,
          action: "EXERCISE_CREATED",
          entityType: "EXERCISE",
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

    return this.getAdmin(exerciseId);
  }

  async updateAdmin(
    actor: AuthContext,
    exerciseId: string,
    dto: UpdateAdminExerciseDto,
  ) {
    const current = await this.getGlobalRaw(exerciseId);

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        "At least one field must be provided.",
      );
    }

    const currentView = await this.getAdmin(exerciseId);

    const muscleGroupIds =
      dto.muscleGroupIds ??
      currentView.muscleGroups.map((item) => item.id);

    const primaryMuscleGroupId =
      dto.primaryMuscleGroupId ??
      currentView.muscleGroups.find((item) => item.isPrimary)?.id ??
      muscleGroupIds[0];

    const equipmentIds =
      dto.equipmentIds ??
      currentView.equipment.map((item) => item.id);

    const mediaAssetIds =
      dto.mediaAssetIds ??
      currentView.media.map((item) => item.id);

    const replaceMuscleGroups =
      dto.muscleGroupIds !== undefined ||
      dto.primaryMuscleGroupId !== undefined;

    if (replaceMuscleGroups) {
      await this.assertCatalogRelations(
        muscleGroupIds,
        primaryMuscleGroupId,
        [],
      );
    }

    if (dto.equipmentIds !== undefined) {
      await this.assertEquipmentIds(equipmentIds);
    }

    if (dto.mediaAssetIds !== undefined) {
      await this.assertMediaOwnership(
        mediaAssetIds,
        actor.userId,
        currentView.media.map((item) => item.id),
      );
    }

    const nextPublicationStatus =
      dto.publicationStatus ?? current.publicationStatus;

    await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.Exercise
        .whereUnique({ id: exerciseId })
        .updateFirst({
          ...(dto.name !== undefined
            ? { name: dto.name.trim() }
            : {}),

          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),

          ...(dto.instructions !== undefined
            ? { instructions: dto.instructions?.trim() || null }
            : {}),

          ...(dto.difficulty !== undefined
            ? { difficulty: dto.difficulty }
            : {}),

          publicationStatus: nextPublicationStatus,

          publishedAt:
            nextPublicationStatus === "PUBLISHED"
              ? current.publishedAt ?? new Date()
              : null,

          archivedAt:
            nextPublicationStatus === "ARCHIVED"
              ? current.archivedAt
              : null,

          updatedById: actor.userId,
        });

      if (!updated) {
        throw new NotFoundException(
          "Global exercise not found.",
        );
      }

      await this.replaceAssociations(
        tx,
        exerciseId,
        {
          muscleGroupIds,
          primaryMuscleGroupId,
          equipmentIds,
          mediaAssetIds,
          replaceMuscleGroups,
          replaceEquipment: dto.equipmentIds !== undefined,
          replaceMedia: dto.mediaAssetIds !== undefined,
        },
      );

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "EXERCISE_UPDATED",
        entityType: "EXERCISE",
        entityId: exerciseId,
        beforeData: {
          name: current.name,
          publicationStatus: current.publicationStatus,
          difficulty: current.difficulty,
        },
        afterData: {
          name: dto.name ?? current.name,
          publicationStatus: nextPublicationStatus,
          difficulty: dto.difficulty ?? current.difficulty,
        },
      });
    });

    return this.getAdmin(exerciseId);
  }

  // ---------------------------------------------------------------------------
  // Dependency scan and archive
  // ---------------------------------------------------------------------------

  async getDependencies(exerciseId: string) {
    await this.getGlobalRaw(exerciseId);

    const dependencies = await this.collectDependencies(
      this.prisma.db,
      exerciseId,
    );

    return {
      exerciseId,
      counts: {
        programTemplates: dependencies.templateLinks.length,
        userPrograms: dependencies.userProgramLinks.length,
        workoutHistory: dependencies.sessionLinks.length,
      },
      total:
        dependencies.templateLinks.length +
        dependencies.userProgramLinks.length +
        dependencies.sessionLinks.length,
    };
  }

  async archiveAdmin(
    actor: AuthContext,
    exerciseId: string,
  ) {
    const current = await this.getGlobalRaw(exerciseId);

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Exercise is already archived.",
      );
    }

    return this.prisma.db.transaction(async (tx) => {
      const dependencies = await this.collectDependencies(
        tx,
        exerciseId,
      );

      const total =
        dependencies.templateLinks.length +
        dependencies.userProgramLinks.length +
        dependencies.sessionLinks.length;

      let taskId: string | null = null;

      if (total > 0) {
        const task = await tx.orm.public.AdminTask.create({
          type: "CONTENT_DEPENDENCY_REVIEW",
          entityType: "EXERCISE",
          entityId: exerciseId,
          title: `Проверить зависимости упражнения: ${current.name}`,
          description: "Упражнение архивировано. Необходимо проверить связанные шаблоны, пользовательские программы и тренировочную историю.",
          createdById: actor.userId,
          dependencySnapshot: {
            programTemplates: dependencies.templateLinks.length,
            userPrograms: dependencies.userProgramLinks.length,
            workoutHistory: dependencies.sessionLinks.length,
          },
        });

        taskId = task.id;

        for (const link of dependencies.templateLinks) {
          await tx.orm.public.AdminTaskItem.create({
            taskId: task.id,
            referenceType: "PROGRAM_TEMPLATE_EXERCISE",
            referenceId: link.id,
            recommendedAction: "Проверить программу-шаблон и заменить архивное упражнение для будущих пользователей.",
          });
        }

        for (const link of dependencies.userProgramLinks) {
          await tx.orm.public.AdminTaskItem.create({
            taskId: task.id,
            referenceType: "USER_PROGRAM_EXERCISE",
            referenceId: link.id,
            recommendedAction: "Проверить персональную программу. Не удалять существующие записи и снимки данных.",
          });
        }

        for (const link of dependencies.sessionLinks) {
          await tx.orm.public.AdminTaskItem.create({
            taskId: task.id,
            referenceType: "WORKOUT_SESSION_EXERCISE",
            referenceId: link.id,
            recommendedAction: "Сохранить тренировочную историю и снимок названия упражнения.",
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
            title: "Архивировано упражнение с зависимостями",
            body: `Упражнение «${current.name}» архивировано. Зависимостей: ${total}.`,
          });
        }
      }

      const updated = await tx.orm.public.Exercise
        .whereUnique({ id: exerciseId })
        .updateFirst({
          publicationStatus: "ARCHIVED",
          archivedAt: new Date(),
          updatedById: actor.userId,
        });

      if (!updated) {
        throw new NotFoundException(
          "Exercise not found.",
        );
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "EXERCISE_ARCHIVED",
        entityType: "EXERCISE",
        entityId: exerciseId,
        beforeData: {
          publicationStatus: current.publicationStatus,
        },
        afterData: {
          publicationStatus: "ARCHIVED",
          dependencyCount: total,
        },
      });

      return {
        success: true,
        exerciseId,
        publicationStatus: "ARCHIVED",
        dependencyCount: total,
        taskId,
      };
    });
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private async getOwnedRaw(
    exerciseId: string,
    userId: string,
  ) {
    const exercise = await this.prisma.db.orm.public.Exercise
      .whereUnique({ id: exerciseId })
      .first();

    if (!exercise || exercise.ownerUserId !== userId) {
      throw new NotFoundException("Exercise not found.");
    }

    return exercise;
  }

  private async getGlobalRaw(exerciseId: string) {
    const exercise = await this.prisma.db.orm.public.Exercise
      .whereUnique({ id: exerciseId })
      .first();

    if (!exercise || exercise.ownerUserId !== null) {
      throw new NotFoundException(
        "Global exercise not found.",
      );
    }

    return exercise;
  }

  private async assertCatalogRelations(
    muscleGroupIds: string[],
    primaryMuscleGroupId: string,
    equipmentIds: string[],
  ): Promise<void> {
    if (
      muscleGroupIds.length === 0 ||
      !muscleGroupIds.includes(primaryMuscleGroupId)
    ) {
      throw new BadRequestException(
        "At least one muscle group and one primary group are required.",
      );
    }

    const db = this.prisma.db.orm.public;

    for (const id of muscleGroupIds) {
      const group = await db.MuscleGroup
        .whereUnique({ id })
        .first();

      if (!group) {
        throw new BadRequestException(
          `Muscle group ${id} does not exist.`,
        );
      }
    }

    await this.assertEquipmentIds(equipmentIds);
  }

  private async assertEquipmentIds(
    equipmentIds: string[],
  ): Promise<void> {
    const db = this.prisma.db.orm.public;

    for (const id of equipmentIds) {
      const equipment = await db.EquipmentItem
        .whereUnique({ id })
        .first();

      if (!equipment) {
        throw new BadRequestException(
          `Equipment item ${id} does not exist.`,
        );
      }
    }
  }

  private async assertMediaOwnership(
    mediaAssetIds: string[],
    userId: string,
    allowedExistingIds: string[] = [],
  ): Promise<void> {
    const db = this.prisma.db.orm.public;

    for (const id of mediaAssetIds) {
      const asset = await db.MediaAsset
        .whereUnique({ id })
        .first();

      if (
        !asset ||
        (
          asset.uploadedById !== userId &&
          !allowedExistingIds.includes(id)
        )
      ) {
        throw new BadRequestException(
          "One or more media files are unavailable to this account.",
        );
      }
    }
  }

  private async replaceAssociations(
    executor: DbExecutor,
    exerciseId: string,
    options: AssociationOptions,
  ): Promise<void> {
    if (options.replaceMuscleGroups) {
      await executor.orm.public.ExerciseMuscleGroup
        .where({ exerciseId })
        .deleteAll();

      for (const muscleGroupId of options.muscleGroupIds) {
        await executor.orm.public.ExerciseMuscleGroup.create({
          exerciseId,
          muscleGroupId,
          isPrimary:
            muscleGroupId === options.primaryMuscleGroupId,
        });
      }
    }

    if (options.replaceEquipment) {
      await executor.orm.public.ExerciseEquipment
        .where({ exerciseId })
        .deleteAll();

      for (const equipmentId of options.equipmentIds) {
        await executor.orm.public.ExerciseEquipment.create({
          exerciseId,
          equipmentId,
        });
      }
    }

    if (options.replaceMedia) {
      await executor.orm.public.ExerciseMedia
        .where({ exerciseId })
        .deleteAll();

      for (
        let index = 0;
        index < options.mediaAssetIds.length;
        index++
      ) {
        await executor.orm.public.ExerciseMedia.create({
          exerciseId,
          mediaAssetId: options.mediaAssetIds[index],
          sortOrder: index,
          isPrimary: index === 0,
        });
      }
    }
  }

  private async attachDetails(
    exercises: ExerciseRow[],
  ) {
    if (exercises.length === 0) {
      return [];
    }

    const db = this.prisma.db.orm.public;

    const exerciseIds = exercises.map((item) => item.id);

    const [
      muscleLinks,
      equipmentLinks,
      mediaLinks,
    ] = await Promise.all([
      db.ExerciseMuscleGroup
        .where((item) => item.exerciseId.in(exerciseIds))
        .all(),

      db.ExerciseEquipment
        .where((item) => item.exerciseId.in(exerciseIds))
        .all(),

      db.ExerciseMedia
        .where((item) => item.exerciseId.in(exerciseIds))
        .all(),
    ]);

    const muscleGroupIds = [
      ...new Set(muscleLinks.map((item) => item.muscleGroupId)),
    ];

    const equipmentIds = [
      ...new Set(equipmentLinks.map((item) => item.equipmentId)),
    ];

    const mediaAssetIds = [
      ...new Set(mediaLinks.map((item) => item.mediaAssetId)),
    ];

    const [
      muscleGroups,
      equipmentItems,
      mediaAssets,
    ] = await Promise.all([
      db.MuscleGroup
        .where((item) => item.id.in(muscleGroupIds))
        .all(),

      db.EquipmentItem
        .where((item) => item.id.in(equipmentIds))
        .all(),

      db.MediaAsset
        .where((item) => item.id.in(mediaAssetIds))
        .all(),
    ]);

    return exercises.map((exercise) => {
      const groups = muscleLinks
        .filter((link) => link.exerciseId === exercise.id)
        .map((link) => {
          const group = muscleGroups.find(
            (item) => item.id === link.muscleGroupId,
          );

          return group
            ? {
                id: group.id,
                name: group.name,
                isPrimary: link.isPrimary,
              }
            : null;
        })
        .filter((item) => item !== null);

      const equipment = equipmentLinks
        .filter((link) => link.exerciseId === exercise.id)
        .map((link) =>
          equipmentItems.find(
            (item) => item.id === link.equipmentId,
          ),
        )
        .filter((item) => item !== undefined)
        .map((item) => ({
          id: item.id,
          name: item.name,
        }));

      const media = mediaLinks
        .filter((link) => link.exerciseId === exercise.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((link) => {
          const asset = mediaAssets.find(
            (item) => item.id === link.mediaAssetId,
          );

          return asset
            ? {
                id: asset.id,
                originalFilename: asset.originalFilename,
                mimeType: asset.mimeType,
                sizeBytes: Number(asset.sizeBytes),
                url: this.mediaService.createSignedUrl(asset.id),
                sortOrder: link.sortOrder,
                isPrimary: link.isPrimary,
              }
            : null;
        })
        .filter((item) => item !== null);

      return {
        id: exercise.id,
        name: exercise.name,
        description: exercise.description,
        instructions: exercise.instructions,
        difficulty: exercise.difficulty,
        publicationStatus: exercise.publicationStatus,
        moderationStatus: exercise.moderationStatus,
        ownerUserId: exercise.ownerUserId,
        createdAt: exercise.createdAt.toISOString(),
        publishedAt: exercise.publishedAt?.toISOString() ?? null,
        archivedAt: exercise.archivedAt?.toISOString() ?? null,
        muscleGroups: groups,
        equipment,
        media,
      };
    });
  }

  private async collectDependencies(
    executor: DbExecutor,
    exerciseId: string,
  ) {
    const [
      templateLinks,
      userProgramLinks,
      sessionLinks,
    ] = await Promise.all([
      executor.orm.public.ProgramDayExercise
        .where({ exerciseId })
        .all(),

      executor.orm.public.UserProgramExercise
        .where({ exerciseId })
        .all(),

      executor.orm.public.WorkoutSessionExercise
        .where({ exerciseId })
        .all(),
    ]);

    return {
      templateLinks,
      userProgramLinks,
      sessionLinks,
    };
  }

  private makeSlug(name: string): string {
    const readable = name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50);

    const base = readable || "exercise";

    return `${base}-${randomBytes(5).toString("hex")}`;
  }
}