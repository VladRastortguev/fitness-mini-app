import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from "@nestjs/common";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import { AdminAccessService } from "./admin-access.service.js";
import { UpdateUserRoleDto } from "./dto/update-user-role.dto.js";

@Controller("admin/users")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("SUPER_ADMIN")
export class AdminAccessController {
  constructor(
    private readonly adminAccessService: AdminAccessService,
  ) {}

  @Patch(":userId/role")
  async updateUserRole(
    @CurrentAuth() auth: AuthContext,
    @Param("userId", new ParseUUIDPipe({ version: "4" })) userId: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.adminAccessService.updateUserRole(
      auth,
      userId,
      dto,
    );
  }
}