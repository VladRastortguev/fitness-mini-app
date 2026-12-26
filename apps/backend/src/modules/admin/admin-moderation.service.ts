import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { ModerateContentDto } from "./dto/moderate-content.dto.js";

type ContentEntityType =
  | "EXERCISE"
  | "WORKOUT_PROGRAM"
  | "FOOD_PRODUCT";

@Injectable()
export class AdminModerationService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async listPending() {
    const db = this.prisma.db.orm.public;

    const [
      exercises,
      programs,
      products,
    ] = await Promise.all([
      db.Exercise
        .where({ moderationStatus: "PENDING" })
        .select(
          "id",
          "name",
          "description",
          "ownerUserId",
          "createdAt",
        )
        .orderBy((item) => item.createdAt.asc())
        .limit(100)
        .all(),

      db.WorkoutProgram
        .where({ moderationStatus: "PENDING" })
        .select(
          "id",
          "name",
          "description",
          "ownerUserId",
          "durationWeeks",
          "goalType",
          "createdAt",
        )
        .orderBy((item) => item.createdAt.asc())
        .limit(100)
        .all(),

      db.FoodProduct
        .where({ moderationStatus: "PENDING" })
        .select(
          "id",
          "name",
          "brand",
          "ownerUserId",
          "nutritionBasis",
          "createdAt",
        )
        .orderBy((item) => item.createdAt.asc())
        .limit(100)
        .all(),
    ]);

    return {
      exercises,
      programs,
      products,
      total:
        exercises.length +
        programs.length +
        products.length,
    };
  }

  async moderate(
    actor: AuthContext,
    entityType: ContentEntityType,
    entityId: string,
    dto: ModerateContentDto,
  ) {
    if (
      entityType !== "EXERCISE" &&
      entityType !== "WORKOUT_PROGRAM" &&
      entityType !== "FOOD_PRODUCT"
    ) {
      throw new BadRequestException(
        "Unsupported content entity type.",
      );
    }

    if (
      dto.action === "REJECT" &&
      !dto.comment?.trim()
    ) {
      throw new BadRequestException(
        "A rejection comment is required.",
      );
    }

    return this.prisma.db.transaction(async (tx) => {
      const publishedAt =
        dto.action === "APPROVE"
          ? new Date()
          : null;

      const moderationStatus =
        dto.action === "APPROVE"
          ? "APPROVED" as const
          : "REJECTED" as const;

      const publicationStatus =
        dto.action === "APPROVE"
          ? "PUBLISHED" as const
          : undefined;

      if (entityType === "EXERCISE") {
        const entity = await tx.orm.public.Exercise
          .whereUnique({ id: entityId })
          .first();

        if (
          !entity ||
          entity.moderationStatus !== "PENDING" ||
          entity.ownerUserId === null
        ) {
          throw new ConflictException(
            "Exercise is not awaiting moderation.",
          );
        }

        const updated = await tx.orm.public.Exercise
          .whereUnique({ id: entityId })
          .updateFirst({
            moderationStatus,
            updatedById: actor.userId,
            ...(dto.action === "APPROVE"
              ? {
                  ownerUserId: null,
                  publicationStatus,
                  publishedAt,
                }
              : {}),
          });

        if (!updated) {
          throw new NotFoundException(
            "Exercise not found.",
          );
        }
      }

      if (entityType === "WORKOUT_PROGRAM") {
        const entity = await tx.orm.public.WorkoutProgram
          .whereUnique({ id: entityId })
          .first();

        if (
          !entity ||
          entity.moderationStatus !== "PENDING" ||
          entity.ownerUserId === null
        ) {
          throw new ConflictException(
            "Program is not awaiting moderation.",
          );
        }

        if (dto.action === "APPROVE") {
          const weeks = await tx.orm.public.ProgramWeek
            .where({ programId: entityId })
            .all();

          const sortedWeeks = [...weeks].sort(
            (a, b) => a.weekNumber - b.weekNumber,
          );

          for (let index = 0; index < sortedWeeks.length; index++) {
            if (sortedWeeks[index].weekNumber !== index + 1) {
              throw new ConflictException(
                "Program weeks must be sequential.",
              );
            }
          }

          if (weeks.length !== entity.durationWeeks) {
            throw new ConflictException(
              "Program must contain all configured weeks.",
            );
          }

          for (const week of weeks) {
            const days = await tx.orm.public.ProgramDay
              .where({ programWeekId: week.id })
              .all();

            const slots = new Set(
              days.map((day) => day.slotNumber),
            );

            if (
              days.length !== 7 ||
              [1, 2, 3, 4, 5, 6, 7].some(
                (slot) => !slots.has(slot),
              )
            ) {
              throw new ConflictException(
                `Week ${week.weekNumber} must contain seven explicit day slots.`,
              );
            }

            for (const day of days) {
              const exerciseLinks = await tx.orm.public.ProgramDayExercise
                .where({ programDayId: day.id })
                .all();

              if (day.isRestDay && exerciseLinks.length > 0) {
                throw new ConflictException(
                  `Rest day ${day.slotNumber} cannot contain exercises.`,
                );
              }

              if (!day.isRestDay && exerciseLinks.length === 0) {
                throw new ConflictException(
                  `Day ${day.slotNumber} must contain exercises or be marked as a rest day.`,
                );
              }

              for (const link of exerciseLinks) {
                const exercise = await tx.orm.public.Exercise
                  .whereUnique({ id: link.exerciseId })
                  .first();

                if (
                  !exercise ||
                  exercise.ownerUserId !== null ||
                  exercise.publicationStatus !== "PUBLISHED" ||
                  !["APPROVED", "NOT_REQUIRED"].includes(
                    exercise.moderationStatus,
                  )
                ) {
                  throw new ConflictException(
                    `Program contains unavailable exercise: ${link.exerciseId}`,
                  );
                }
              }
            }
          }
        }

        const updated = await tx.orm.public.WorkoutProgram
          .whereUnique({ id: entityId })
          .updateFirst({
            moderationStatus,
            updatedById: actor.userId,
            ...(dto.action === "APPROVE"
              ? {
                  ownerUserId: null,
                  publicationStatus,
                  publishedAt,
                }
              : {}),
          });

        if (!updated) {
          throw new NotFoundException(
            "Program not found.",
          );
        }
      }

      if (entityType === "FOOD_PRODUCT") {
        const entity = await tx.orm.public.FoodProduct
          .whereUnique({ id: entityId })
          .first();

        if (
          !entity ||
          entity.moderationStatus !== "PENDING" ||
          entity.ownerUserId === null
        ) {
          throw new ConflictException(
            "Food product is not awaiting moderation.",
          );
        }

        const updated = await tx.orm.public.FoodProduct
          .whereUnique({ id: entityId })
          .updateFirst({
            moderationStatus,
            updatedById: actor.userId,
            ...(dto.action === "APPROVE"
              ? {
                  ownerUserId: null,
                  publicationStatus,
                  publishedAt,
                }
              : {}),
          });

        if (!updated) {
          throw new NotFoundException(
            "Food product not found.",
          );
        }
      }

      await tx.orm.public.ContentModerationEvent.create({
        entityType,
        entityId,
        action:
          dto.action === "APPROVE"
            ? "APPROVED"
            : "REJECTED",
        fromStatus: "PENDING",
        toStatus: moderationStatus,
        actorUserId: actor.userId,
        comment: dto.comment ?? null,
      });

      const moderationTasks = await tx.orm.public.AdminTask
        .where({
          type: "CONTENT_MODERATION",
          entityType,
          entityId,
        })
          .all();

      for (const task of moderationTasks) {
        if (
          task.status === "OPEN" ||
          task.status === "IN_PROGRESS"
        ) {
          await tx.orm.public.AdminTask
            .whereUnique({ id: task.id })
            .updateFirst({
              status: "RESOLVED",
              resolvedAt: new Date(),
            });
        }
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action:
          dto.action === "APPROVE"
            ? `CONTENT_${entityType}_APPROVED`
            : `CONTENT_${entityType}_REJECTED`,
          entityType,
          entityId,
          beforeData: {
          moderationStatus: "PENDING",
          },
          afterData: {
            moderationStatus,
            comment: dto.comment ?? null,
          },
        });

      return {
        success: true,
        entityType,
        entityId,
        moderationStatus,
      };
    });
  }
}