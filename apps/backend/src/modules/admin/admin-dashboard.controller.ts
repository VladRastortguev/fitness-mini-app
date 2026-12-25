import {
  Controller,
  Get,
  UseGuards,
} from "@nestjs/common";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

import { AdminDashboardService } from "./admin-dashboard.service.js";

@Controller("admin/overview")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminDashboardController {
  constructor(
    private readonly dashboardService: AdminDashboardService,
  ) {}

  @Get()
  async getOverview() {
    return this.dashboardService.getOverview();
  }
}