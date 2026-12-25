import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Put,
  UseGuards,
} from "@nestjs/common";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import type { AuthContext } from "../../common/auth/auth.types.js";

import { AuthGuard } from "../../common/guards/auth.guard.js";

import { ProfileService } from "./profile.service.js";

import { UpdateProfileDto } from "./dto/update-profile.dto.js";
import { UpdateSettingsDto } from "./dto/update-settings.dto.js";
import { SetGoalDto } from "./dto/set-goal.dto.js";

@Controller("profile")
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async getProfile(@CurrentAuth() auth: AuthContext) {
    return this.profileService.getProfile(auth.userId);
  }

  @Patch()
  async updateProfile(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.profileService.updateProfile(
      auth.userId,
      dto,
    );
  }

  @Patch("settings")
  async updateSettings(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.profileService.updateSettings(
      auth.userId,
      dto,
    );
  }

  @Put("goal")
  async setPrimaryGoal(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: SetGoalDto,
  ) {
    return this.profileService.setPrimaryGoal(
      auth.userId,
      dto,
    );
  }

  @Delete("goal")
  async cancelPrimaryGoal(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.profileService.cancelPrimaryGoal(
      auth.userId,
    );
  }
}