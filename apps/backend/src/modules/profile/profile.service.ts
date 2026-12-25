import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { UpdateProfileDto } from "./dto/update-profile.dto.js";
import { UpdateSettingsDto } from "./dto/update-settings.dto.js";
import { SetGoalDto } from "./dto/set-goal.dto.js";

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const [profile, settings, activeGoal] = await Promise.all([
      this.prisma.db.orm.public.UserProfile
        .whereUnique({ userId })
        .first(),

      this.prisma.db.orm.public.UserSettings
        .whereUnique({ userId })
        .first(),

      this.prisma.db.orm.public.UserGoal
        .where({
          userId,
          status: "ACTIVE",
        })
        .first(),
    ]);

    if (!profile || !settings) {
      throw new InternalServerErrorException(
        "User profile is not initialized.",
      );
    }

    return {
      profile,
      settings,
      activeGoal,
    };
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ) {
    const data: {
      birthDate?: string | null;
      calculationSex?: "FEMALE" | "MALE" | null;
      heightCm?: string | null;
      trainingExperience?:
        | "BEGINNER"
        | "INTERMEDIATE"
        | "ADVANCED"
        | null;
      activityLevel?:
        | "SEDENTARY"
        | "LIGHTLY_ACTIVE"
        | "MODERATELY_ACTIVE"
        | "VERY_ACTIVE"
        | "EXTRA_ACTIVE"
        | null;
    } = {};

    if (dto.birthDate !== undefined) {
      data.birthDate = dto.birthDate;
    }

    if (dto.calculationSex !== undefined) {
      data.calculationSex = dto.calculationSex;
    }

    if (dto.heightCm !== undefined) {
      data.heightCm =
        dto.heightCm === null
          ? null
          : dto.heightCm.toFixed(2);
    }

    if (dto.trainingExperience !== undefined) {
      data.trainingExperience = dto.trainingExperience;
    }

    if (dto.activityLevel !== undefined) {
      data.activityLevel = dto.activityLevel;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        "At least one profile field must be provided.",
      );
    }

    const updatedProfile = await this.prisma.db.orm.public.UserProfile
      .whereUnique({ userId })
      .updateFirst(data);

    if (!updatedProfile) {
      throw new NotFoundException("User profile not found.");
    }

    return updatedProfile;
  }

  async updateSettings(
    userId: string,
    dto: UpdateSettingsDto,
  ) {
    const data: {
      timezone?: string;
      language?: string;
      weightUnit?: "KG" | "LB";
      heightUnit?: "CM" | "INCH";
    } = {};

    if (dto.timezone !== undefined) {
      try {
        new Intl.DateTimeFormat("en-US", {
          timeZone: dto.timezone,
        }).format();

        data.timezone = dto.timezone;
      } catch {
        throw new BadRequestException(
          "Invalid timezone.",
        );
      }
    }

    if (dto.language !== undefined) {
      data.language = dto.language;
    }

    if (dto.weightUnit !== undefined) {
      data.weightUnit = dto.weightUnit;
    }

    if (dto.heightUnit !== undefined) {
      data.heightUnit = dto.heightUnit;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        "At least one setting must be provided.",
      );
    }

    const updatedSettings = await this.prisma.db.orm.public.UserSettings
      .whereUnique({ userId })
      .updateFirst(data);

    if (!updatedSettings) {
      throw new NotFoundException("User settings not found.");
    }

    return updatedSettings;
  }

  async setPrimaryGoal(
    userId: string,
    dto: SetGoalDto,
  ) {
    const startedOn = new Date()
      .toISOString()
      .slice(0, 10);

    return this.prisma.db.transaction(async (tx) => {
      // Закрываем предыдущую основную цель.
      await tx.orm.public.UserGoal
        .where({
          userId,
          status: "ACTIVE",
        })
        .updateAll({
          status: "CANCELLED",
        });

      // Создаём новую основную цель.
      return tx.orm.public.UserGoal.create({
        userId,
        goalType: dto.goalType,
        targetValue:
          dto.targetValue == null
            ? null
            : dto.targetValue.toFixed(2),
        targetUnit: dto.targetUnit ?? null,
        status: "ACTIVE",
        startedOn,
        targetDate: dto.targetDate ?? null,
      });
    });
  }

  async cancelPrimaryGoal(userId: string) {
    const affectedRows = await this.prisma.db.orm.public.UserGoal
      .where({
        userId,
        status: "ACTIVE",
      })
      .updateAndCount({
        status: "CANCELLED",
      });

    return {
      success: true,
      affectedRows,
    };
  }
}