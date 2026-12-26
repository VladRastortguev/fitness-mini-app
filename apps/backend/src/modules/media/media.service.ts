import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";

import {
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import {
  mkdir,
  readFile,
  unlink,
  writeFile,
} from "node:fs/promises";

import {
  dirname,
  resolve,
  sep,
} from "node:path";

import { PrismaService } from "../../prisma/prisma.service.js";

export interface UploadedImage {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

interface DetectedImage {
  mimeType: string;
  extension: string;
}

@Injectable()
export class MediaService {
  private readonly maxFileSize = 8 * 1024 * 1024;

  private readonly storageDirectory = resolve(
    process.cwd(),
    process.env.MEDIA_LOCAL_DIR || "uploads",
  );

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async uploadImage(
    file: UploadedImage,
    userId: string,
  ) {
    if (!file || !Buffer.isBuffer(file.buffer)) {
      throw new BadRequestException(
        "Image file is required.",
      );
    }

    if (
      file.buffer.length === 0 ||
      file.buffer.length > this.maxFileSize
    ) {
      throw new BadRequestException(
        "Image must be between 1 byte and 8 MB.",
      );
    }

    const detected = this.detectImage(file.buffer);

    if (!detected) {
      throw new BadRequestException(
        "Unsupported image format. Use JPEG, PNG, WebP or GIF.",
      );
    }

    if (
      file.mimetype &&
      file.mimetype !== detected.mimeType &&
      file.mimetype !== "application/octet-stream"
    ) {
      throw new BadRequestException(
        "Image MIME type does not match the file content.",
      );
    }

    const storageKey =
      `exercise-media/${randomUUID()}.${detected.extension}`;

    const absolutePath = this.resolveStoragePath(storageKey);

    await mkdir(dirname(absolutePath), {
      recursive: true,
    });

    await writeFile(
      absolutePath,
      file.buffer,
      { flag: "wx" },
    );

    try {
      const originalFilename = file.originalname
        .replace(/[\\/]/g, "_")
        .replace(/[^\p{L}\p{N}._ -]/gu, "")
        .slice(0, 255) || "exercise-image";

      const asset = await this.prisma.db.orm.public.MediaAsset.create({
        uploadedById: userId,
        storageKey,
        originalFilename,
        mimeType: detected.mimeType,
        sizeBytes: BigInt(file.buffer.length),
      });

      return {
        id: asset.id,
        originalFilename: asset.originalFilename,
        mimeType: asset.mimeType,
        sizeBytes: Number(asset.sizeBytes),
        url: this.createSignedUrl(asset.id),
      };
    } catch (error) {
      await unlink(absolutePath).catch(() => undefined);
      throw error;
    }
  }

  createSignedUrl(mediaAssetId: string): string {
    const expires = Math.floor(Date.now() / 1000) + 900;

    const signature = this.sign(
      mediaAssetId,
      expires,
    );

    const configuredBase =
      process.env.MEDIA_PUBLIC_BASE_URL?.trim();

    const baseUrl = (
      configuredBase ||
      `http://127.0.0.1:${process.env.PORT || 3000}/api/v1`
    ).replace(/\/+$/, "");

    const url = new URL(
      `${baseUrl}/media/${mediaAssetId}`,
    );

    url.searchParams.set("expires", String(expires));
    url.searchParams.set("signature", signature);

    return url.toString();
  }

  async readSignedImage(
    mediaAssetId: string,
    expiresValue: string,
    signature: string,
  ) {
    const expires = Number(expiresValue);
    const now = Math.floor(Date.now() / 1000);

    if (
      !Number.isSafeInteger(expires) ||
      expires <= now ||
      expires > now + 900
    ) {
      throw new UnauthorizedException(
        "Media URL has expired or is invalid.",
      );
    }

    const expectedSignature = this.sign(
      mediaAssetId,
      expires,
    );

    if (!this.safeEqual(signature, expectedSignature)) {
      throw new UnauthorizedException(
        "Invalid media signature.",
      );
    }

    const asset = await this.prisma.db.orm.public.MediaAsset
      .whereUnique({ id: mediaAssetId })
      .first();

    if (!asset) {
      throw new NotFoundException(
        "Media asset not found.",
      );
    }

    const absolutePath = this.resolveStoragePath(
      asset.storageKey,
    );

    let buffer: Buffer;

    try {
      buffer = await readFile(absolutePath);
    } catch {
      throw new NotFoundException(
        "Media file not found.",
      );
    }

    return {
      buffer,
      mimeType: asset.mimeType,
      originalFilename: asset.originalFilename,
    };
  }

  private sign(
    mediaAssetId: string,
    expires: number,
  ): string {
    const secret = process.env.MEDIA_SIGNING_SECRET?.trim();

    if (!secret || Buffer.byteLength(secret) < 32) {
      throw new InternalServerErrorException(
        "MEDIA_SIGNING_SECRET must contain at least 32 bytes.",
      );
    }

    return createHmac("sha256", secret)
      .update(`${mediaAssetId}:${expires}`)
      .digest("hex");
  }

  private safeEqual(
    left: string,
    right: string,
  ): boolean {
    if (
      !/^[a-f0-9]{64}$/i.test(left) ||
      !/^[a-f0-9]{64}$/i.test(right)
    ) {
      return false;
    }

    const leftBuffer = Buffer.from(left, "hex");
    const rightBuffer = Buffer.from(right, "hex");

    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }

  private resolveStoragePath(storageKey: string): string {
    const absolutePath = resolve(
      this.storageDirectory,
      ...storageKey.split("/"),
    );

    const rootPrefix = this.storageDirectory.endsWith(sep)
      ? this.storageDirectory
      : `${this.storageDirectory}${sep}`;

    if (!absolutePath.startsWith(rootPrefix)) {
      throw new BadRequestException(
        "Invalid media storage path.",
      );
    }

    return absolutePath;
  }

  private detectImage(
    buffer: Buffer,
  ): DetectedImage | null {
    const pngSignature = Buffer.from([
      137, 80, 78, 71, 13, 10, 26, 10,
    ]);

    if (buffer.subarray(0, 8).equals(pngSignature)) {
      return {
        mimeType: "image/png",
        extension: "png",
      };
    }

    if (
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return {
        mimeType: "image/jpeg",
        extension: "jpg",
      };
    }

    const gifHeader = buffer.subarray(0, 6).toString("ascii");

    if (
      gifHeader === "GIF87a" ||
      gifHeader === "GIF89a"
    ) {
      return {
        mimeType: "image/gif",
        extension: "gif",
      };
    }

    if (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return {
        mimeType: "image/webp",
        extension: "webp",
      };
    }

    return null;
  }
}