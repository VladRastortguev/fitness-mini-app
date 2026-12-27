import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import { ProgramsService } from "./programs.service.js";

import { QueryProgramsDto } from "./dto/query-programs.dto.js";

@Controller("programs")
@UseGuards(AuthGuard)
export class ProgramsController {
  constructor(
    private readonly programsService: ProgramsService,
  ) {}

  @Get()
  async list(
    @Query() query: QueryProgramsDto,
  ) {
    return this.programsService.listForUser(
      query,
    );
  }

  @Get(":programId")
  async get(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "programId",
      new ParseUUIDPipe({ version: "4" }),
    )
    programId: string,
  ) {
    return this.programsService.getForUser(
      programId,
      auth.userId,
    );
  }
}