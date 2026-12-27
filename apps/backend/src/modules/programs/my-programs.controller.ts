import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../../common/guards/auth.guard.js";

import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type {
  AuthContext,
} from "../../common/auth/auth.types.js";

import { ProgramsService } from "./programs.service.js";

import {
  CreateProgramDto,
  UpdateProgramDto,
} from "./dto/program.dto.js";

@Controller("me/programs")
@UseGuards(AuthGuard)
export class MyProgramsController {
  constructor(
    private readonly programsService: ProgramsService,
  ) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.programsService.listMine(
      auth.userId,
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

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body() dto: CreateProgramDto,
  ) {
    return this.programsService.createPersonal(
      auth.userId,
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
    @Body() dto: UpdateProgramDto,
  ) {
    return this.programsService.updatePersonal(
      auth.userId,
      programId,
      dto,
    );
  }

  @Post(":programId/submit")
  async submit(
    @CurrentAuth() auth: AuthContext,
    @Param(
      "programId",
      new ParseUUIDPipe({ version: "4" }),
    )
    programId: string,
  ) {
    return this.programsService.submitPersonal(
      auth.userId,
      programId,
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
    return this.programsService.archivePersonal(
      auth.userId,
      programId,
    );
  }
}