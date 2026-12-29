import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { CreateFoodProductDto } from "./dto/create-food-product.dto.js";
import { UpdateFoodProductDto } from "./dto/update-food-product.dto.js";
import { QueryFoodProductsDto } from "./dto/query-food-products.dto.js";
import { UpdateFoodCategoryDto } from "./dto/food-category.dto.js";

import {
  and,
  or,
} from "@prisma/orm-postgres/orm-client";

@Injectable()
export class FoodProductsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private validateServings(
    servings: CreateFoodProductDto["servings"],
  ) {
    if (!servings?.length) {
      return;
    }

    const names = servings.map(
      (item) => item.name.trim().toLowerCase(),
    );

    if (new Set(names).size !== names.length) {
      throw new BadRequestException(
        "Serving names must be unique.",
      );
    }

    if (
      servings.filter((item) => item.isDefault).length > 1
    ) {
      throw new BadRequestException(
        "Only one default serving is allowed.",
      );
    }
  }

  private async assertCategory(
    categoryId?: string | null,
  ) {
    if (!categoryId) {
      return;
    }

    const category = await this.prisma.db.orm.public.FoodCategory
      .whereUnique({ id: categoryId })
      .first();

    if (!category) {
      throw new BadRequestException(
        "Food category not found.",
      );
    }
  }

  private async getServings(productId: string) {
    const rows = await this.prisma.db.orm.public.FoodProductServing
      .where({
        productId,
        isActive: true,
      })
      .orderBy((item) => item.sortOrder.asc())
      .all();

    return rows.map((item) => ({
      ...item,
      quantityInBaseUnit: String(item.quantityInBaseUnit),
    }));
  }

  private async serializeProduct(product: any) {
    const [category, servings] = await Promise.all([
      product.categoryId
        ? this.prisma.db.orm.public.FoodCategory
            .whereUnique({ id: product.categoryId })
            .first()
        : null,

      this.getServings(product.id),
    ]);

    return {
      ...product,
      caloriesPer100: String(product.caloriesPer100),
      proteinPer100: String(product.proteinPer100),
      fatPer100: String(product.fatPer100),
      carbsPer100: String(product.carbsPer100),
      category,
      servings,
    };
  }

  async getCategories() {
    return this.prisma.db.orm.public.FoodCategory
      .orderBy((item) => item.name.asc())
      .all();
  }

  async listForUser(
    userId: string,
    query: QueryFoodProductsDto,
  ) {
    const db = this.prisma.db.orm.public;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const offset = (page - 1) * limit;

    const search = query.q?.trim();

    const filteredQuery = db.FoodProduct
      .where((product) =>
        or(
          and(
            product.ownerUserId.isNull(),
            product.publicationStatus.eq("PUBLISHED"),
          ),
          and(
            product.ownerUserId.eq(userId),
            product.publicationStatus.neq("ARCHIVED"),
          ),
        ),
      )
      .with((products) =>
        query.categoryId !== undefined
          ? products.where({
              categoryId: query.categoryId,
            })
          : undefined,
      )
      .with((products) =>
        query.publicationStatus !== undefined
          ? products.where({
              publicationStatus: query.publicationStatus,
            })
          : undefined,
      )
      .with((products) =>
        search
          ? products.where((product) =>
              or(
                product.name.ilike(`%${search}%`),
                product.brand.ilike(`%${search}%`),
                product.description.ilike(`%${search}%`),
              ),
            )
          : undefined,
      );

    const [rows, count] = await Promise.all([
      filteredQuery
        .orderBy([
          (product) => product.name.asc(),
          (product) => product.id.asc(),
        ])
        .limit(limit)
        .offset(offset)
        .all(),

      filteredQuery.aggregate((aggregate) => ({
        total: aggregate.count(),
      })),
    ]);

    const items = await Promise.all(
      rows.map((item) =>
        this.serializeProduct(item),
      ),
    );

    return {
      items,
      page,
      limit,
      total: count.total,
      totalPages: Math.ceil(count.total / limit),
    };
  }

  async listPersonal(
    userId: string,
    query: QueryFoodProductsDto,
  ) {
    const db = this.prisma.db.orm.public;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const search = query.q?.trim();

    const filteredQuery = db.FoodProduct
      .where({
        ownerUserId: userId,
      })
      .with((products) =>
        query.categoryId !== undefined
          ? products.where({
              categoryId: query.categoryId,
            })
          : undefined,
      )
      .with((products) =>
        query.publicationStatus !== undefined
          ? products.where({
              publicationStatus: query.publicationStatus,
            })
          : undefined,
      )
      .with((products) =>
        search
          ? products.where((product) =>
              or(
                product.name.ilike(`%${search}%`),
                product.brand.ilike(`%${search}%`),
                product.description.ilike(`%${search}%`),
              ),
            )
          : undefined,
      );

    const [rows, count] = await Promise.all([
      filteredQuery
        .orderBy([
          (product) => product.updatedAt.desc(),
          (product) => product.id.desc(),
        ])
        .limit(limit)
        .offset(offset)
        .all(),

      filteredQuery.aggregate((aggregate) => ({
        total: aggregate.count(),
      })),
    ]);

    const items = await Promise.all(
      rows.map((item) =>
        this.serializeProduct(item),
      ),
    );

    return {
      items,
      page,
      limit,
      total: count.total,
      totalPages: Math.ceil(count.total / limit),
    };
  }

  async getForUser(
    productId: string,
    userId: string,
  ) {
    const product = await this.prisma.db.orm.public.FoodProduct
      .whereUnique({ id: productId })
      .first();

    if (!product) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    const isGlobal =
      product.ownerUserId === null &&
      product.publicationStatus === "PUBLISHED";

    const isOwner =
      product.ownerUserId === userId;

    if (!isGlobal && !isOwner) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    return this.serializeProduct(product);
  }

  async createPersonal(
    userId: string,
    dto: CreateFoodProductDto,
  ) {
    this.validateServings(dto.servings);
    await this.assertCategory(dto.categoryId);

    const productId = await this.prisma.db.transaction(
      async (tx) => {
        const product = await tx.orm.public.FoodProduct.create({
          categoryId: dto.categoryId ?? null,
          name: dto.name.trim(),
          brand: dto.brand?.trim() || null,
          description: dto.description?.trim() || null,
          nutritionBasis: dto.nutritionBasis,
          caloriesPer100: dto.caloriesPer100.toFixed(2),
          proteinPer100: dto.proteinPer100.toFixed(2),
          fatPer100: dto.fatPer100.toFixed(2),
          carbsPer100: dto.carbsPer100.toFixed(2),
          publicationStatus: "DRAFT",
          moderationStatus: "NOT_SUBMITTED",
          ownerUserId: userId,
          createdById: userId,
          updatedById: null,
          publishedAt: null,
          archivedAt: null,
        });

        const servings = dto.servings ?? [];

        for (let index = 0; index < servings.length; index++) {
          const serving = servings[index];

          await tx.orm.public.FoodProductServing.create({
            productId: product.id,
            name: serving.name.trim(),
            quantityInBaseUnit:
              serving.quantityInBaseUnit.toFixed(2),
            isDefault:
              serving.isDefault ??
              (index === 0),
            isActive: true,
            sortOrder: index,
          });
        }

        return product.id;
      },
    );

    return this.getForUser(productId, userId);
  }

  async updatePersonal(
    userId: string,
    productId: string,
    dto: UpdateFoodProductDto,
  ) {
    const db = this.prisma.db.orm.public;

    const current = await db.FoodProduct
      .where({
        id: productId,
        ownerUserId: userId,
      })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived products cannot be edited.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Product cannot be edited while moderation is pending.",
      );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        "At least one field must be provided.",
      );
    }

    this.validateServings(dto.servings);

    if (dto.categoryId !== undefined) {
      await this.assertCategory(dto.categoryId);
    }

    return this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.FoodProduct
        .whereUnique({ id: productId })
        .updateFirst({
          ...(dto.categoryId !== undefined
            ? { categoryId: dto.categoryId }
            : {}),
          ...(dto.name !== undefined
            ? { name: dto.name.trim() }
            : {}),
          ...(dto.brand !== undefined
            ? { brand: dto.brand?.trim() || null }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.nutritionBasis !== undefined
            ? { nutritionBasis: dto.nutritionBasis }
            : {}),
          ...(dto.caloriesPer100 !== undefined
            ? { caloriesPer100: dto.caloriesPer100.toFixed(2) }
            : {}),
          ...(dto.proteinPer100 !== undefined
            ? { proteinPer100: dto.proteinPer100.toFixed(2) }
            : {}),
          ...(dto.fatPer100 !== undefined
            ? { fatPer100: dto.fatPer100.toFixed(2) }
            : {}),
          ...(dto.carbsPer100 !== undefined
            ? { carbsPer100: dto.carbsPer100.toFixed(2) }
            : {}),
          ...(current.moderationStatus === "REJECTED"
            ? { moderationStatus: "NOT_SUBMITTED" as const }
            : {}),
          updatedById: userId,
        });

      if (!updated) {
        throw new NotFoundException(
          "Food product not found.",
        );
      }

      if (dto.servings !== undefined) {
        const existingServings =
          await tx.orm.public.FoodProductServing
            .where({ productId })
            .all();

        const existingIds = new Set(
          existingServings.map((item) => item.id),
        );

        const submittedIds = dto.servings
          .map((item) => item.id)
          .filter((id): id is string => Boolean(id));

        if (
          new Set(submittedIds).size !== submittedIds.length
        ) {
          throw new BadRequestException(
            "A serving cannot be submitted more than once.",
          );
        }

        for (const id of submittedIds) {
          if (!existingIds.has(id)) {
            throw new BadRequestException(
              "Serving does not belong to this product.",
            );
          }
        }

        // Деактивируем прежний список, но не удаляем записи.
        await tx.orm.public.FoodProductServing
          .where({
            productId,
            isActive: true,
          })
          .updateAll({
            isActive: false,
          });

        // Обновляем существующие порции и создаём новые.
        for (
          let index = 0;
          index < dto.servings.length;
          index++
        ) {
          const serving = dto.servings[index];

          const data = {
            name: serving.name.trim(),

            quantityInBaseUnit:
              serving.quantityInBaseUnit.toFixed(2),

            isDefault:
              serving.isDefault ?? (index === 0),

            sortOrder: index,

            isActive: true,
          };

          if (serving.id) {
            const updatedServing =
              await tx.orm.public.FoodProductServing
                .whereUnique({ id: serving.id })
                .updateFirst(data);

              if (!updatedServing) {
                throw new NotFoundException(
                  "Food product serving not found.",
                );
              }
          } else {
            await tx.orm.public.FoodProductServing.create({
              productId,
              ...data,
            });
          }
        }
      }

      if (current.moderationStatus === "REJECTED") {
        await tx.orm.public.ContentModerationEvent.create({
          entityType: "FOOD_PRODUCT",
          entityId: productId,
          action: "RETURNED_FOR_CHANGES",
          fromStatus: "REJECTED",
          toStatus: "NOT_SUBMITTED",
          actorUserId: userId,
          comment: "Пользователь изменил продукт после отклонения.",
        });
      }

      return {
        success: true,
        productId,
      };
    });
  }

  async submitPersonal(
    userId: string,
    productId: string,
  ) {
    const current = await this.prisma.db.orm.public.FoodProduct
      .where({
        id: productId,
        ownerUserId: userId,
      })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived products cannot be submitted.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Product is already awaiting moderation.",
      );
    }

    if (
      current.moderationStatus !== "NOT_SUBMITTED" &&
      current.moderationStatus !== "REJECTED"
    ) {
      throw new ConflictException(
        "Product cannot be submitted in its current state.",
      );
    }

    return this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.FoodProduct
        .whereUnique({ id: productId })
        .updateFirst({
          moderationStatus: "PENDING",
          publicationStatus: "DRAFT",
          updatedById: userId,
        });

      await tx.orm.public.ContentModerationEvent.create({
        entityType: "FOOD_PRODUCT",
        entityId: productId,
        action: "SUBMITTED",
        fromStatus: current.moderationStatus,
        toStatus: "PENDING",
        actorUserId: userId,
        comment: null,
      });

      const task = await tx.orm.public.AdminTask.create({
        type: "CONTENT_MODERATION",
        entityType: "FOOD_PRODUCT",
        entityId: productId,
        title: `Проверить продукт: ${current.name}`,
        description: "Пользователь отправил личный продукт на модерацию.",
        createdById: userId,
      });

      const admins = await tx.orm.public.User
        .where((user) =>
          user.role.in(["ADMIN", "SUPER_ADMIN"]),
        )
        .select("id", "status")
        .all();

      for (const admin of admins) {
        if (admin.status !== "ACTIVE") {
          continue;
        }

        await tx.orm.public.AdminNotification.create({
          adminId: admin.id,
          taskId: task.id,
          title: "Новый продукт на модерации",
          body: `Пользователь отправил продукт «${current.name}» на проверку.`,
        });
      }

      return {
        success: true,
        productId,
        moderationStatus: "PENDING",
        taskId: task.id,
      };
    });
  }

  async archivePersonal(
    userId: string,
    productId: string,
  ) {
    const current = await this.prisma.db.orm.public.FoodProduct
      .where({
        id: productId,
        ownerUserId: userId,
      })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Food product not found.",
      );
    }

    if (current.moderationStatus === "PENDING") {
      throw new ConflictException(
        "Product cannot be archived while moderation is pending.",
      );
    }

    await this.prisma.db.orm.public.FoodProduct
      .whereUnique({ id: productId })
      .updateFirst({
        publicationStatus: "ARCHIVED",
        archivedAt: new Date(),
        updatedById: userId,
      });

    return {
      success: true,
      productId,
    };
  }

  // ---------------------------------------------------------------------------
  // Admin global catalog
  // ---------------------------------------------------------------------------

  async listAdmin(
    query: QueryFoodProductsDto,
  ) {
    const db = this.prisma.db.orm.public;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const offset = (page - 1) * limit;

    const search = query.q?.trim();

    const filteredQuery = db.FoodProduct
      .where({
        ownerUserId: null,
      })
      .with((products) =>
        query.publicationStatus !== undefined
          ? products.where({
              publicationStatus: query.publicationStatus,
            })
          : undefined,
      )
      .with((products) =>
        query.categoryId !== undefined
          ? products.where({
              categoryId: query.categoryId,
            })
          : undefined,
      )
      .with((products) =>
        search
          ? products.where((product) =>
              or(
                product.name.ilike(`%${search}%`),
                product.brand.ilike(`%${search}%`),
                product.description.ilike(`%${search}%`),
              ),
            )
          : undefined,
      );

    const [rows, count] = await Promise.all([
      filteredQuery
        .orderBy([
          (product) => product.createdAt.desc(),
          (product) => product.id.desc(),
        ])
        .limit(limit)
        .offset(offset)
        .all(),

      filteredQuery.aggregate((aggregate) => ({
        total: aggregate.count(),
      })),
    ]);

    const items = await Promise.all(
      rows.map((item) =>
        this.serializeProduct(item),
      ),
    );

    return {
      items,
      page,
      limit,
      total: count.total,
      totalPages: Math.ceil(count.total / limit),
    };
  }

  async createAdmin(
    actor: AuthContext,
    dto: CreateFoodProductDto,
    publicationStatus: "DRAFT" | "PUBLISHED",
  ) {
    this.validateServings(dto.servings);
    await this.assertCategory(dto.categoryId);

    const productId = await this.prisma.db.transaction(
      async (tx) => {
        const product = await tx.orm.public.FoodProduct.create({
          categoryId: dto.categoryId ?? null,
          name: dto.name.trim(),
          brand: dto.brand?.trim() || null,
          description: dto.description?.trim() || null,
          nutritionBasis: dto.nutritionBasis,
          caloriesPer100: dto.caloriesPer100.toFixed(2),
          proteinPer100: dto.proteinPer100.toFixed(2),
          fatPer100: dto.fatPer100.toFixed(2),
          carbsPer100: dto.carbsPer100.toFixed(2),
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

        for (let index = 0; index < (dto.servings ?? []).length; index++) {
          const serving = dto.servings![index];

          await tx.orm.public.FoodProductServing.create({
            productId: product.id,
            name: serving.name.trim(),
            quantityInBaseUnit:
              serving.quantityInBaseUnit.toFixed(2),
            isDefault:
              serving.isDefault ??
              (index === 0),
            isActive: true,
            sortOrder: index,
          });
        }

        await tx.orm.public.AdminAuditLog.create({
          adminId: actor.userId,
          action: "FOOD_PRODUCT_CREATED",
          entityType: "FOOD_PRODUCT",
          entityId: product.id,
          beforeData: null,
          afterData: {
            name: product.name,
            publicationStatus,
          },
        });

        return product.id;
      },
    );

    const product = await this.prisma.db.orm.public.FoodProduct
      .whereUnique({ id: productId })
      .first();

    return product
      ? this.serializeProduct(product)
      : null;
  }

  async updateAdmin(
    actor: AuthContext,
    productId: string,
    dto: UpdateFoodProductDto,
    publicationStatus?: "DRAFT" | "PUBLISHED",
  ) {
    const current = await this.prisma.db.orm.public.FoodProduct
      .where({
        id: productId,
        ownerUserId: null,
      })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Global food product not found.",
      );
    }

    if (current.publicationStatus === "ARCHIVED") {
      throw new ConflictException(
        "Archived products cannot be edited.",
      );
    }

    if (dto.categoryId !== undefined) {
      await this.assertCategory(dto.categoryId);
    }

    this.validateServings(dto.servings);

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.FoodProduct
        .whereUnique({ id: productId })
        .updateFirst({
          ...(dto.categoryId !== undefined
            ? { categoryId: dto.categoryId }
            : {}),
          ...(dto.name !== undefined
            ? { name: dto.name.trim() }
            : {}),
          ...(dto.brand !== undefined
            ? { brand: dto.brand?.trim() || null }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.nutritionBasis !== undefined
            ? { nutritionBasis: dto.nutritionBasis }
            : {}),
          ...(dto.caloriesPer100 !== undefined
            ? { caloriesPer100: dto.caloriesPer100.toFixed(2) }
            : {}),
          ...(dto.proteinPer100 !== undefined
            ? { proteinPer100: dto.proteinPer100.toFixed(2) }
            : {}),
          ...(dto.fatPer100 !== undefined
            ? { fatPer100: dto.fatPer100.toFixed(2) }
            : {}),
          ...(dto.carbsPer100 !== undefined
            ? { carbsPer100: dto.carbsPer100.toFixed(2) }
            : {}),
          ...(publicationStatus !== undefined
            ? {
                publicationStatus,
                publishedAt:
                  publicationStatus === "PUBLISHED"
                    ? new Date()
                    : null,
              }
            : {}),
          updatedById: actor.userId,
        });

      if (dto.servings !== undefined) {
        const currentServings = await tx.orm.public.FoodProductServing
          .where({ productId })
          .all();

        const currentServingIds = new Set(
          currentServings.map((item) => item.id),
        );

        const incomingServingIds = dto.servings
          .map((serving) => serving.id)
          .filter((id): id is string => id !== undefined);

        if (
          new Set(incomingServingIds).size !==
            incomingServingIds.length
        ) {
          throw new BadRequestException(
            "One serving cannot be included more than once.",
          );
        }

        for (const servingId of incomingServingIds) {
          if (!currentServingIds.has(servingId)) {
            throw new BadRequestException(
              "Serving does not belong to this food product.",
            );
          }
        }

        await tx.orm.public.FoodProductServing
          .where({ productId, isActive: true })
          .updateAll({ isActive: false });

          for (let index = 0; index < dto.servings.length; index++) {
            const serving = dto.servings[index];

            const data = {
              name: serving.name.trim(),
              quantityInBaseUnit:
                serving.quantityInBaseUnit.toFixed(2),
              isDefault:
                serving.isDefault ??
                (index === 0),
              sortOrder: index,
              isActive: true,
            };

            if (serving.id !== undefined) {
              const updatedServing = await tx.orm.public.FoodProductServing
                .whereUnique({ id: serving.id })
                .updateFirst(data);

              if (!updatedServing) {
                throw new NotFoundException(
                  "Food product serving not found.",
                );
              }
            } else {
              await tx.orm.public.FoodProductServing.create({
                productId,
                ...data,
              });
            }
          }
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "FOOD_PRODUCT_UPDATED",
        entityType: "FOOD_PRODUCT",
        entityId: productId,
        beforeData: {
          name: current.name,
          publicationStatus: current.publicationStatus,
        },
        afterData: {
          name: dto.name ?? current.name,
          publicationStatus:
            publicationStatus ?? current.publicationStatus,
        },
      });
    });

    const updated = await this.prisma.db.orm.public.FoodProduct
      .whereUnique({ id: productId })
      .first();

    return updated
      ? this.serializeProduct(updated)
      : null;
  }

  async getDependencies(productId: string) {
    const product = await this.prisma.db.orm.public.FoodProduct
      .where({
        id: productId,
        ownerUserId: null,
      })
      .first();

    if (!product) {
      throw new NotFoundException(
        "Global food product not found.",
      );
    }

    const entries = await this.prisma.db.orm.public.FoodDiaryEntry
      .where({ foodProductId: productId })
      .all();

    // Не раскрываем администраторам личные записи дневника.
    return {
      productId,
      total: entries.length,
      counts: {
        foodDiaryEntries: entries.length,
      },
    };
  }

  async archiveAdmin(
    actor: AuthContext,
    productId: string,
  ) {
    const current = await this.prisma.db.orm.public.FoodProduct
      .where({
        id: productId,
        ownerUserId: null,
      })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Global food product not found.",
      );
    }

    if (current.publicationStatus === "ARCHIVED") {
      return {
        success: true,
        productId,
        dependencyCount: 0,
        taskId: null,
      };
    }

    const dependencies = await this.getDependencies(productId);

    return this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.FoodProduct
        .whereUnique({ id: productId })
        .updateFirst({
          publicationStatus: "ARCHIVED",
          archivedAt: new Date(),
          updatedById: actor.userId,
        });

      let taskId: string | null = null;

      if (dependencies.total > 0) {
        const task = await tx.orm.public.AdminTask.create({
          type: "CONTENT_DEPENDENCY_REVIEW",
          entityType: "FOOD_PRODUCT",
          entityId: productId,
          title: `Проверить зависимости продукта: ${current.name}`,
          description:
            `Продукт архивирован. В истории питания осталось ${dependencies.total} использований. Историю сохранить.`,
          dependencySnapshot: {
            foodDiaryEntries: dependencies.total,
          },
          createdById: actor.userId,
        });

        taskId = task.id;

        const admins = await tx.orm.public.User
          .where((user) =>
            user.role.in(["ADMIN", "SUPER_ADMIN"]),
          )
          .select("id", "status")
          .all();

        for (const admin of admins) {
          if (admin.status !== "ACTIVE") continue;

          await tx.orm.public.AdminNotification.create({
            adminId: admin.id,
            taskId: task.id,
            title: "Архивирован используемый продукт",
            body:
              `Продукт «${current.name}» использовался в ${dependencies.total} записях дневника. Историю необходимо сохранить.`,
          });
        }
      }

      await tx.orm.public.AdminAuditLog.create({
        adminId: actor.userId,
        action: "FOOD_PRODUCT_ARCHIVED",
        entityType: "FOOD_PRODUCT",
        entityId: productId,
        beforeData: {
          publicationStatus: current.publicationStatus,
        },
        afterData: {
          publicationStatus: "ARCHIVED",
          dependencyCount: dependencies.total,
        },
      });

      return {
        success: true,
        productId,
        dependencyCount: dependencies.total,
        taskId,
      };
    });
  }

  async createCategory(
    actor: AuthContext,
    name: string,
    slug: string,
  ) {
    
    const categories = await this.prisma.db.orm.public.FoodCategory.all();

    const normalizedName = name.trim().toLowerCase();
    const normalizedSlug = slug.trim().toLowerCase();

    const existing = categories.some(
      (category) =>
        category.name.trim().toLowerCase() === normalizedName ||
        category.slug.toLowerCase() === normalizedSlug,
    );

    if (existing) {
        throw new ConflictException(
          "Category name or slug already exists.",
        );
    }

    const category = await this.prisma.db.orm.public.FoodCategory.create({
      name: name.trim(),
      slug: slug.trim(),
    });

    await this.prisma.db.orm.public.AdminAuditLog.create({
      adminId: actor.userId,
      action: "FOOD_CATEGORY_CREATED",
      entityType: "FOOD_PRODUCT",
      entityId: null,
      beforeData: null,
      afterData: {
        categoryId: category.id,
        name: category.name,
        slug: category.slug,
      },
    });

    return category;
  }

  async updateCategory(
    actor: AuthContext,
    categoryId: string,
    dto: UpdateFoodCategoryDto,
  ) {
    if (
      dto.name === undefined &&
      dto.slug === undefined
    ) {
      throw new BadRequestException(
        "At least one category field must be provided.",
      );
    }

    const db = this.prisma.db.orm.public;

    const current = await db.FoodCategory
      .whereUnique({ id: categoryId })
      .first();

    if (!current) {
      throw new NotFoundException(
        "Food category not found.",
      );
    }

    const name =
      dto.name !== undefined
        ? dto.name.trim()
        : current.name;

    const slug =
      dto.slug !== undefined
        ? dto.slug.trim().toLowerCase()
        : current.slug;

    const categories = await db.FoodCategory.all();

    const duplicate = categories.some(
      (category) =>
        category.id !== categoryId &&
        (
          category.name.trim().toLowerCase() ===
            name.toLowerCase() ||
          category.slug.toLowerCase() ===
            slug.toLowerCase()
        ),
    );

    if (duplicate) {
      throw new ConflictException(
        "Category name or slug already exists.",
      );
    }

    const updated = await db.FoodCategory
      .whereUnique({ id: categoryId })
      .updateFirst({
        name,
        slug,
      });

    if (!updated) {
      throw new NotFoundException(
        "Food category not found.",
      );
    }

    await db.AdminAuditLog.create({
      adminId: actor.userId,
      action: "FOOD_CATEGORY_UPDATED",
      entityType: "FOOD_PRODUCT",
      entityId: null,
      beforeData: {
        categoryId,
        name: current.name,
        slug: current.slug,
      },
      afterData: {
        categoryId,
        name: updated.name,
        slug: updated.slug,
      },
    });

    return updated;
  }
}