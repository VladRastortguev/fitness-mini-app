import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Body,
  Query,
  UseGuards,
} from "@nestjs/common";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";

import { AdminUsersService } from "./admin-users.service.js";

import { AdminUsersQueryDto } from "./dto/admin-users-query.dto.js";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto.js";
import { UpdateUserRoleDto } from "../admin-access/dto/update-user-role.dto.js";

@Controller("admin/users")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminUsersController {
  constructor(
    private readonly adminUsersService: AdminUsersService,
  ) {}

  @Get()
  async listUsers(
    @Query() query: AdminUsersQueryDto,
  ) {
    return this.adminUsersService.listUsers(query);
  }

  @Get(":userId")
  async getUser(
    @Param("userId", new ParseUUIDPipe({ version: "4" }))
    userId: string,
  ) {
    return this.adminUsersService.getUser(userId);
  }

  @Patch(":userId/status")
  async updateStatus(
    @CurrentAuth() auth: AuthContext,
    @Param("userId", new ParseUUIDPipe({ version: "4" }))
    userId: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminUsersService.updateStatus(
      auth,
      userId,
      dto,
    );
  }

  @Patch(":userId/role")
  @Roles("SUPER_ADMIN")
  async updateRole(
    @CurrentAuth() auth: AuthContext,
    @Param("userId", new ParseUUIDPipe({ version: "4" }))
    userId: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.adminUsersService.updateRole(
      auth,
      userId,
      dto,
    );
  }
}