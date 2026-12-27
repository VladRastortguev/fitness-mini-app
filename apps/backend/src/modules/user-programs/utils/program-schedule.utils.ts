export const WEEKDAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export interface ProgramDayMapping {
  slotNumber: number;
  isRestDay: boolean;
}

export interface WeekdayMapping {
  slotNumber: number;
  weekday: Weekday;
}

/**
 * Проверяет правильность календарной даты.
 *
 * Принимает только формат YYYY-MM-DD.
 * Не допускает невозможные даты вроде 2026-02-31.
 */
export function isValidDateOnly(
  value: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value
    .split("-")
    .map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day),
  );

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Получает текущую календарную дату
 * в часовом поясе пользователя.
 */
export function getDateInTimezone(
  instant: Date,
  timezone: string,
): string {
  const formatter = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  );

  const parts = formatter.formatToParts(instant);

  const year = parts.find(
    (part) => part.type === "year",
  )?.value;

  const month = parts.find(
    (part) => part.type === "month",
  )?.value;

  const day = parts.find(
    (part) => part.type === "day",
  )?.value;

  if (!year || !month || !day) {
    throw new Error(
      "Could not resolve local calendar date.",
    );
  }

  return `${year}-${month}-${day}`;
}

/**
 * Проверяет существование часового пояса.
 */
export function isValidTimezone(
  timezone: string,
): boolean {
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Прибавляет календарные дни.
 *
 * Используем UTC исключительно для арифметики
 * календарных дат, а не для определения
 * пользовательского часового пояса.
 */
export function addCalendarDays(
  dateString: string,
  days: number,
): string {
  if (!isValidDateOnly(dateString)) {
    throw new Error("Invalid date.");
  }

  if (!Number.isInteger(days)) {
    throw new Error(
      "Days must be an integer.",
    );
  }

  const [year, month, day] = dateString
    .split("-")
    .map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day + days),
  );

  return date.toISOString().slice(0, 10);
}

/**
 * Разница между двумя календарными датами.
 */
export function differenceInCalendarDays(
  from: string,
  to: string,
): number {
  if (
    !isValidDateOnly(from) ||
    !isValidDateOnly(to)
  ) {
    throw new Error("Invalid date range.");
  }

  const [fromYear, fromMonth, fromDay] = from
    .split("-")
    .map(Number);

  const [toYear, toMonth, toDay] = to
    .split("-")
    .map(Number);

  const fromTime = Date.UTC(
    fromYear,
    fromMonth - 1,
    fromDay,
  );

  const toTime = Date.UTC(
    toYear,
    toMonth - 1,
    toDay,
  );

  return Math.round(
    (toTime - fromTime) / 86400000,
  );
}

/**
 * Возвращает индекс дня недели.
 *
 * MONDAY = 0
 * SUNDAY = 6
 */
export function getWeekdayIndex(
  dateString: string,
): number {
  if (!isValidDateOnly(dateString)) {
    throw new Error("Invalid date.");
  }

  const [year, month, day] = dateString
    .split("-")
    .map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day),
  );

  return (date.getUTCDay() + 6) % 7;
}

/**
 * Получает дату выбранного weekday
 * внутри семидневного интервала программы.
 *
 * Программная неделя начинается с startDate,
 * а не обязательно с понедельника.
 */
export function getScheduledDate(
  startDate: string,
  weekNumber: number,
  weekday: Weekday,
): string {
  if (
    !Number.isInteger(weekNumber) ||
    weekNumber < 1 ||
    weekNumber > 52
  ) {
    throw new Error("Invalid week number.");
  }

  const weekStart = addCalendarDays(
    startDate,
    (weekNumber - 1) * 7,
  );

  const currentWeekdayIndex =
    getWeekdayIndex(weekStart);

  const targetWeekdayIndex =
    WEEKDAYS.indexOf(weekday);

  const offset =
    (
      targetWeekdayIndex -
      currentWeekdayIndex +
      7
    ) % 7;

  return addCalendarDays(
    weekStart,
    offset,
  );
}

/**
 * Нормализует дни недели.
 *
 * Порядок всегда понедельник-воскресенье.
 */
export function normalizeWeekdays(
  weekdays: string[],
): Weekday[] {
  const input = new Set(weekdays);

  if (input.size !== weekdays.length) {
    throw new Error(
      "Duplicate training weekdays are not allowed.",
    );
  }

  if (
    weekdays.some(
      (day) =>
        !WEEKDAYS.includes(day as Weekday),
    )
  ) {
    throw new Error(
      "Invalid training weekday.",
    );
  }

  return WEEKDAYS.filter(
    (weekday) => input.has(weekday),
  );
}

/**
 * Распределяет семь календарных дней
 * между тренировочными и днями отдыха.
 *
 * Тренировочные слоты получают выбранные
 * пользователем weekdays.
 *
 * Остальные слоты получают оставшиеся weekdays.
 */
export function mapProgramSlotsToWeekdays(
  days: ProgramDayMapping[],
  selectedWeekdays: Weekday[],
): WeekdayMapping[] {
  if (days.length !== 7) {
    throw new Error(
      "Program week must contain exactly seven days.",
    );
  }

  const slots = new Set(
    days.map((day) => day.slotNumber),
  );

  if (
    slots.size !== 7 ||
    [1, 2, 3, 4, 5, 6, 7].some(
      (slot) => !slots.has(slot),
    )
  ) {
    throw new Error(
      "Program week must contain slots 1 through 7.",
    );
  }

  const trainingDays = [...days]
    .filter((day) => !day.isRestDay)
    .sort(
      (a, b) => a.slotNumber - b.slotNumber,
    );

  const restDays = [...days]
    .filter((day) => day.isRestDay)
    .sort(
      (a, b) => a.slotNumber - b.slotNumber,
    );

  if (trainingDays.length === 0) {
    throw new Error(
      "Program must contain at least one training day.",
    );
  }

  if (
    trainingDays.length !== selectedWeekdays.length
  ) {
    throw new Error(
      `Select exactly ${trainingDays.length} training weekdays.`,
    );
  }

  const normalized = normalizeWeekdays(
    selectedWeekdays,
  );

  const unusedWeekdays = WEEKDAYS.filter(
    (day) => !normalized.includes(day),
  );

  const mapping: WeekdayMapping[] = [];

  trainingDays.forEach((day, index) => {
    mapping.push({
      slotNumber: day.slotNumber,
      weekday: normalized[index],
    });
  });

  restDays.forEach((day, index) => {
    mapping.push({
      slotNumber: day.slotNumber,
      weekday: unusedWeekdays[index],
    });
  });

  return mapping.sort(
    (a, b) => a.slotNumber - b.slotNumber,
  );
}