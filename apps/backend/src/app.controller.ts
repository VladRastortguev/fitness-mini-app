import {
  Controller,
  Get,
  ServiceUnavailableException,
} from "@nestjs/common";

import { AppService } from "./app.service.js";
import { PrismaService } from "./prisma/prisma.service.js";

@Controller("health")
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prismaService: PrismaService,
  ) {}

  @Get()
  getHealth() {
    return this.appService.getHealth();
  }

  @Get("ready")
  async getReadiness() {
    try {
      await this.prismaService.checkConnection();

      return {
        status: "ok",
        database: "ok",
      };
    } catch {
      throw new ServiceUnavailableException({
        status: "error",
        database: "unavailable",
      });
    }
  }
}