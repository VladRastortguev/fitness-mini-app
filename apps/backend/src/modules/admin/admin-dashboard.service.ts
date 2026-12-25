import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class AdminDashboardService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getOverview() {
    const db = this.prisma.db.orm.public;

    const [
      allUsers,
      activeUsers,
      blockedUsers,
      admins,
      pendingExercises,
      pendingPrograms,
      pendingProducts,
      openTasks,
    ] = await Promise.all([
      db.User.aggregate((agg) => ({
        count: agg.count(),
      })),

      db.User.where({ status: "ACTIVE" })
        .aggregate((agg) => ({
          count: agg.count(),
        })),

      db.User.where({ status: "BLOCKED" })
        .aggregate((agg) => ({
          count: agg.count(),
        })),

      db.User.where((user) =>
        user.role.in(["ADMIN", "SUPER_ADMIN"]),
      ).aggregate((agg) => ({
        count: agg.count(),
      })),

      db.Exercise.where({
        moderationStatus: "PENDING",
      }).aggregate((agg) => ({
        count: agg.count(),
      })),

      db.WorkoutProgram.where({
        moderationStatus: "PENDING",
      }).aggregate((agg) => ({
        count: agg.count(),
      })),

      db.FoodProduct.where({
        moderationStatus: "PENDING",
      }).aggregate((agg) => ({
        count: agg.count(),
      })),

      db.AdminTask.where({
        status: "OPEN",
      }).aggregate((agg) => ({
        count: agg.count(),
      })),
    ]);

    return {
      users: {
        total: allUsers.count,
        active: activeUsers.count,
        blocked: blockedUsers.count,
        administrators: admins.count,
      },
      moderation: {
        exercises: pendingExercises.count,
        programs: pendingPrograms.count,
        products: pendingProducts.count,
        total:
          pendingExercises.count +
          pendingPrograms.count +
          pendingProducts.count,
      },
      adminTasks: {
        open: openTasks.count,
      },
    };
  }
}