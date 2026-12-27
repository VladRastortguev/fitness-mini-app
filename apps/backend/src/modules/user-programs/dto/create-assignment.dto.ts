import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  Matches,
} from "class-validator";

import { WEEKDAYS } from "../utils/program-schedule.utils.js";

import type {
  Weekday,
} from "../utils/program-schedule.utils.js";

export class CreateAssignmentDto {
  @IsString()
  @Matches(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  )
  programId!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsIn([...WEEKDAYS], { each: true })
  trainingWeekdays!: Weekday[];
}