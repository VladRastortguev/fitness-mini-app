import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
} from "class-validator";

import { WEEKDAYS } from "../utils/program-schedule.utils.js";

import type {
  Weekday,
} from "../utils/program-schedule.utils.js";

export class UpdateScheduleDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsIn([...WEEKDAYS], { each: true })
  trainingWeekdays!: Weekday[];
}