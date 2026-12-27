import {
  describe,
  expect,
  it,
} from "vitest";

import {
  addCalendarDays,
  differenceInCalendarDays,
  getScheduledDate,
  getWeekdayIndex,
  isValidDateOnly,
  mapProgramSlotsToWeekdays,
  normalizeWeekdays,
} from "./program-schedule.utils.js";

describe("Program schedule utilities", () => {
  it("accepts valid date-only values", () => {
    expect(
      isValidDateOnly("2026-12-28"),
    ).toBe(true);
  });

  it("rejects impossible dates", () => {
    expect(
      isValidDateOnly("2026-02-31"),
    ).toBe(false);
  });

  it("rejects incorrect date formats", () => {
    expect(
      isValidDateOnly("28.12.2026"),
    ).toBe(false);
  });

  it("adds calendar days", () => {
    expect(
      addCalendarDays(
        "2026-12-28",
        7,
      ),
    ).toBe("2027-01-04");
  });

  it("calculates calendar day differences", () => {
    expect(
      differenceInCalendarDays(
        "2026-12-28",
        "2027-01-04",
      ),
    ).toBe(7);
  });

  it("maps Monday to index zero", () => {
    expect(
      getWeekdayIndex("2026-12-28"),
    ).toBe(0);
  });

  it("maps Sunday to index six", () => {
    expect(
      getWeekdayIndex("2027-01-03"),
    ).toBe(6);
  });

  it("normalizes weekdays", () => {
    expect(
      normalizeWeekdays([
        "FRIDAY",
        "MONDAY",
        "WEDNESDAY",
      ]),
    ).toEqual([
      "MONDAY",
      "WEDNESDAY",
      "FRIDAY",
    ]);
  });

  it("rejects duplicate weekdays", () => {
    expect(() =>
      normalizeWeekdays([
        "MONDAY",
        "MONDAY",
      ]),
    ).toThrow();
  });

  it("calculates Monday schedule", () => {
    expect(
      getScheduledDate(
        "2026-12-28",
        1,
        "MONDAY",
      ),
    ).toBe("2026-12-28");
  });

  it("calculates Friday schedule", () => {
    expect(
      getScheduledDate(
        "2026-12-28",
        1,
        "FRIDAY",
      ),
    ).toBe("2027-01-01");
  });

  it("calculates second week schedule", () => {
    expect(
      getScheduledDate(
        "2026-12-28",
        2,
        "MONDAY",
      ),
    ).toBe("2027-01-04");
  });

  it("supports a program starting in the middle of a week", () => {
    expect(
      getScheduledDate(
        "2026-12-30",
        1,
        "MONDAY",
      ),
    ).toBe("2027-01-04");
  });

  it("maps three training days and four rest days", () => {
    const result = mapProgramSlotsToWeekdays(
      [
        { slotNumber: 1, isRestDay: false },
        { slotNumber: 2, isRestDay: true },
        { slotNumber: 3, isRestDay: false },
        { slotNumber: 4, isRestDay: true },
        { slotNumber: 5, isRestDay: false },
        { slotNumber: 6, isRestDay: true },
        { slotNumber: 7, isRestDay: true },
      ],
      [
        "MONDAY",
        "WEDNESDAY",
        "FRIDAY",
      ],
    );

    expect(result).toHaveLength(7);

    expect(result.find(
      (item) => item.slotNumber === 1,
    )?.weekday).toBe("MONDAY");

    expect(result.find(
      (item) => item.slotNumber === 3,
    )?.weekday).toBe("WEDNESDAY");

    expect(result.find(
      (item) => item.slotNumber === 5,
    )?.weekday).toBe("FRIDAY");
  });

  it("rejects an incorrect number of selected weekdays", () => {
    expect(() =>
      mapProgramSlotsToWeekdays(
        [
          { slotNumber: 1, isRestDay: false },
          { slotNumber: 2, isRestDay: true },
          { slotNumber: 3, isRestDay: false },
          { slotNumber: 4, isRestDay: true },
          { slotNumber: 5, isRestDay: false },
          { slotNumber: 6, isRestDay: true },
          { slotNumber: 7, isRestDay: true },
        ],
        ["MONDAY", "FRIDAY"],
      ),
    ).toThrow();
  });

  it("rejects an incomplete program week", () => {
    expect(() =>
      mapProgramSlotsToWeekdays(
        [
          { slotNumber: 1, isRestDay: false },
          { slotNumber: 2, isRestDay: true },
          { slotNumber: 3, isRestDay: false },
        ],
        ["MONDAY", "FRIDAY"],
      ),
    ).toThrow();
  });
});