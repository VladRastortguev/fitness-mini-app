import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from "@nestjs/common";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";

import { AdminModerationService } from "./admin-moderation.service.js";
import { ModerateContentDto } from "./dto/moderate-content.dto.js";

@Controller("admin/moderation")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminModerationController {
  constructor(
    private readonly moderationService: AdminModerationService,
  ) {}

  @Get()
  async listPending() {
    return this.moderationService.listPending();
  }

  @Patch(":entityType/:entityId")
  async moderate(
    @CurrentAuth() auth: AuthContext,
    @Param("entityType") entityType:
      | "EXERCISE"
      | "WORKOUT_PROGRAM"
      | "FOOD_PRODUCT",
    @Param(
      "entityId",
      new ParseUUIDPipe({ version: "4" }),
    )
    entityId: string,
    @Body() dto: ModerateContentDto,
  ) {
    return this.moderationService.moderate(
      auth,
      entityType,
      entityId,
      dto,
    );
  }
}