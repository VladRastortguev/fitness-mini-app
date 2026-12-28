import {
  BadRequestException,
} from "@nestjs/common";

export function validatePeriodDates(
  startDate: string,
  endDate?: string | null,
) {
  const start = new Date(`${startDate}T12:00:00.000Z`);

  if (
    Number.isNaN(start.getTime()) ||
    start.toISOString().slice(0, 10) !== startDate
  ) {
    throw new BadRequestException(
      "Invalid start date.",
    );
  }

  const today = new Date()
    .toISOString()
    .slice(0, 10);

  if (startDate > today) {
    throw new BadRequestException(
      "A recorded period cannot start in the future.",
    );
  }

  if (endDate) {
    const end = new Date(`${endDate}T12:00:00.000Z`);

    if (
      Number.isNaN(end.getTime()) ||
      end.toISOString().slice(0, 10) !== endDate ||
      endDate < startDate ||
      endDate > today
    ) {
      throw new BadRequestException(
        "Invalid period end date.",
      );
    }
  }
}

export function addDays(
  dateString: string,
  days: number,
): string {
  const date = new Date(
    `${dateString}T12:00:00.000Z`,
  );

  date.setUTCDate(
    date.getUTCDate() + days,
  );

  return date.toISOString().slice(0, 10);
}

export function inferCycleLength(
  startDates: string[],
): number | null {
  if (startDates.length < 2) {
    return null;
  }

  const sorted = [...startDates].sort();

  const gaps: number[] = [];

  for (let index = 1; index < sorted.length; index++) {
    const difference =
      new Date(`${sorted[index]}T12:00:00.000Z`).getTime() -
      new Date(`${sorted[index - 1]}T12:00:00.000Z`).getTime();

    const days = Math.round(
      difference / 86400000,
    );

    if (days >= 21 && days <= 45) {
      gaps.push(days);
    }
  }

  if (!gaps.length) {
    return null;
  }

  return Math.round(
    gaps.reduce((sum, item) => sum + item, 0) /
    gaps.length,
  );
}