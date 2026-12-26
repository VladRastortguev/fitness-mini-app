import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";

import { FileInterceptor } from "@nestjs/platform-express";

import type { Response } from "express";

import { MediaService } from "./media.service.js";

import { AuthGuard } from "../../common/guards/auth.guard.js";
import { AdminSessionGuard } from "../../common/guards/admin-session.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";

import { Roles } from "../../common/decorators/roles.decorator.js";
import { CurrentAuth } from "../../common/decorators/current-user.decorator.js";

import type { AuthContext } from "../../common/auth/auth.types.js";

import type { UploadedImage } from "./media.service.js";

@Controller("media")
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
  ) {}

  @Post("upload")
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor("file", {
      limits: {
        fileSize: 8 * 1024 * 1024,
      },
    }),
  )
  async upload(
    @CurrentAuth() auth: AuthContext,
    @UploadedFile() file: UploadedImage | undefined,
  ) {
    if (!file) {
      throw new BadRequestException(
        "Image file is required.",
      );
    }

    return this.mediaService.uploadImage(
      file,
      auth.userId,
    );
  }

  @Get(":mediaAssetId")
  async getImage(
    @Param(
      "mediaAssetId",
      new ParseUUIDPipe({ version: "4" }),
    )
    mediaAssetId: string,
    @Query("expires") expires: string,
    @Query("signature") signature: string,
    @Res() response: Response,
  ) {
    const image = await this.mediaService.readSignedImage(
      mediaAssetId,
      expires ?? "",
      signature ?? "",
    );

    const safeFilename = image.originalFilename
      .replace(/["\\\r\n]/g, "_");

    response
      .status(200)
      .setHeader("Content-Type", image.mimeType)
      .setHeader("Content-Length", String(image.buffer.length))
      .setHeader(
        "Content-Disposition",
        `inline; filename="${safeFilename}"`,
      )
      .setHeader("Cache-Control", "private, max-age=900")
      .setHeader("X-Content-Type-Options", "nosniff")
      .end(image.buffer);
  }
}

@Controller("admin/media")
@UseGuards(AdminSessionGuard, RolesGuard)
@Roles("ADMIN", "SUPER_ADMIN")
export class AdminMediaController {
  constructor(
    private readonly mediaService: MediaService,
  ) {}

  @Post("upload")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: {
        fileSize: 8 * 1024 * 1024,
      },
    }),
  )
  async upload(
    @CurrentAuth() auth: AuthContext,
    @UploadedFile() file: UploadedImage | undefined,
  ) {
    if (!file) {
      throw new BadRequestException(
        "Image file is required.",
      );
    }

    return this.mediaService.uploadImage(
      file,
      auth.userId,
    );
  }
}