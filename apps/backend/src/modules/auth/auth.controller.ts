import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";

import type { Request } from "express";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import type { AuthContext } from "../../common/auth/auth.types.js";

import { AuthGuard } from "../../common/guards/auth.guard.js";

import { AuthService } from "./auth.service.js";
import { TelegramAuthDto } from "./dto/telegram-auth.dto.js";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("telegram")
  @HttpCode(HttpStatus.OK)
  async telegramLogin(
    @Body() dto: TelegramAuthDto,
    @Req() request: Request,
  ) {
    return this.authService.authenticateTelegram(
      dto.initData,
      dto.timezone,
      {
        ipAddress: request.ip ?? null,
        userAgent: request.get("user-agent") ?? null,
      },
    );
  }

  @Get("me")
  @UseGuards(AuthGuard)
  async getMe(@CurrentAuth() auth: AuthContext) {
    return this.authService.getCurrentUser(auth.userId);
  }

  @Post("logout")
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentAuth() auth: AuthContext) {
    await this.authService.logout(auth.sessionId);

    return {
      success: true,
      message: "Session revoked.",
    };
  }
}