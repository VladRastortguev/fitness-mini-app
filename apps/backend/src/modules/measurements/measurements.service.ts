import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

import { CreateMeasurementDto } from "./dto/create-measurement.dto.js";
import type {
  MeasurementType,
} from "./dto/create-measurement.dto.js";

import { UpdateMeasurementDto } from "./dto/update-measurement.dto.js";
import { QueryMeasurementsDto } from "./dto/query-measurements.dto.js";

import {
  getDateEndExclusive,
  getDateStart,
  getMeasurementUnit,
  normalizeMeasuredAt,
  validateMeasurementValue,
} from "./measurements.rules.js";

@Injectable()
export class MeasurementsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getMeasurements(
    userId: string,
    query: QueryMeasurementsDto,
  ) {
    if (
      query.from &&
      query.to &&
      getDateStart(query.from).getTime() >=
        getDateEndExclusive(query.to).getTime()
    ) {
      throw new BadRequestException(
        "The start date must not be after the end date.",
      );
    }

    const rows = await this.prisma.db.orm.public.BodyMeasurement
      .where({ userId })
      .orderBy(
        (measurement) =>
          measurement.measuredAt.desc(),
      )
      .all();

    const from = query.from
      ? getDateStart(query.from).getTime()
      : null;

    const to = query.to
      ? getDateEndExclusive(query.to).getTime()
      : null;

    const items = rows.filter((item) => {
      if (
        query.measurementType &&
        item.measurementType !== query.measurementType
      ) {
        return false;
      }

      const measuredAt = new Date(item.measuredAt).getTime();

      if (
        from !== null &&
        measuredAt < from
      ) {
        return false;
      }

      if (
        to !== null &&
        measuredAt >= to
      ) {
        return false;
      }

      return true;
    });

    return {
      items: items.map((item) => ({
        ...item,
        value: String(item.value),
      })),
      total: items.length,
    };
  }

  async createMeasurement(
    userId: string,
    dto: CreateMeasurementDto,
  ) {
    validateMeasurementValue(
      dto.measurementType,
      dto.value,
    );

    const unit = getMeasurementUnit(
      dto.measurementType,
    );

    return this.prisma.db.orm.public.BodyMeasurement.create({
      userId,
      measurementType: dto.measurementType,
      value: dto.value.toFixed(2),
      unit,
      measuredAt: normalizeMeasuredAt(
        dto.measuredAt,
      ),
      notes: dto.notes?.trim() || null,
    });
  }

  async updateMeasurement(
    userId: string,
    measurementId: string,
    dto: UpdateMeasurementDto,
  ) {
    const db = this.prisma.db.orm.public;

    const existing = await db.BodyMeasurement
      .where({
        id: measurementId,
        userId,
      })
      .first();

    if (!existing) {
      throw new NotFoundException(
        "Measurement not found.",
      );
    }

    const nextType =
      dto.measurementType ??
      (existing.measurementType as MeasurementType);

    const nextValue =
      dto.value ??
      Number(existing.value);

    validateMeasurementValue(
      nextType,
      nextValue,
    );

    const data: {
      measurementType?: MeasurementType;
      value?: string;
      unit?: "KG" | "CM" | "PERCENT";
      measuredAt?: Date;
      notes?: string | null;
    } = {};

    if (dto.measurementType !== undefined) {
      data.measurementType = nextType;
      data.unit = getMeasurementUnit(nextType);
    }

    if (dto.value !== undefined) {
      data.value = nextValue.toFixed(2);
    }

    if (dto.measuredAt !== undefined) {
      data.measuredAt = normalizeMeasuredAt(
        dto.measuredAt,
      );
    }

    if (
      Object.prototype.hasOwnProperty.call(
        dto,
        "notes",
      )
    ) {
      data.notes = dto.notes?.trim() || null;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        "At least one field must be provided.",
      );
    }

    const updated = await db.BodyMeasurement
      .whereUnique({
        id: measurementId,
      })
      .updateFirst(data);

    if (!updated) {
      throw new NotFoundException(
        "Measurement not found.",
      );
    }

    return {
      ...updated,
      value: String(updated.value),
    };
  }

  async deleteMeasurement(
    userId: string,
    measurementId: string,
  ) {
    const db = this.prisma.db.orm.public;

    const existing = await db.BodyMeasurement
      .where({
        id: measurementId,
        userId,
      })
      .first();

    if (!existing) {
      throw new NotFoundException(
        "Measurement not found.",
      );
    }

    await db.BodyMeasurement
      .where({
        id: measurementId,
        userId,
      })
      .deleteAll();

    return {
      success: true,
      id: measurementId,
    };
  }
}