import {
  Body,
  Controller,
  Get,
  Put,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { NotificationsService } from "./notifications.service.js";
import { UpdateNotificationPreferenceDto } from "./dto/update-notification-preference.dto.js";

@Controller("me")
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(
    private readonly service: NotificationsService,
  ) {}

  @Get("notification-preferences")
  async preferences(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.getPreferences(
      auth.userId,
    );
  }

  @Put("notification-preferences")
  async updatePreference(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: UpdateNotificationPreferenceDto,
  ) {
    return this.service.updatePreference(
      auth.userId,
      dto,
    );
  }

  @Get("notifications")
  async history(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.getHistory(
      auth.userId,
    );
  }
}