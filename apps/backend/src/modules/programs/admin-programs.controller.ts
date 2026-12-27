import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";

import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";

import { RolesGuard } from "../../common/guards/roles.guard.js";

import { Roles } from "../../common/decorators/roles.decorator.js";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import { ProgramsService } from "./programs.service.js";

import { AdminProgramDto } from "./dto/program.dto.js";

import { QueryProgramsDto } from "./dto/query-programs.dto.js";

@Controller("admin/programs")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminProgramsController {
  constructor(
    private readonly programsService: ProgramsService,
  ) {}

  @Get()
  async list(
    @Query() query: QueryProgramsDto,
  ) {
    return this.programsService.listAdmin(
      query,
    );
  }

  @Get(":programId/dependencies")
  async dependencies(
    @Param(
      "programId",
      new ParseUUIDPipe({ version: "4" }),
    )
    programId: string,
  ) {
    return this.programsService.getDependencies(
      programId,
    );
  }

  @Get(":programId")
  async get(
    @Param(
      "programId",
      new ParseUUIDPipe({ version: "4" }),
    )
    programId: string,
  ) {
    return this.programsService.getAdmin(
      programId,
    );
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: AdminProgramDto,
  ) {
    return this.programsService.createAdmin(
      auth,
      dto,
    );
  }

  @Patch(":programId")
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "programId",
      new ParseUUIDPipe({ version: "4" }),
    )
    programId: string,
    @Body() dto: AdminProgramDto,
  ) {
    return this.programsService.updateAdmin(
      auth,
      programId,
      dto,
    );
  }

  @Post(":programId/archive")
  async archive(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "programId",
      new ParseUUIDPipe({ version: "4" }),
    )
    programId: string,
  ) {
    return this.programsService.archiveAdmin(
      auth,
      programId,
    );
  }
}