import { IsIn } from "class-validator";

export class UpdateAdminTaskDto {
  @IsIn([
    "OPEN",
    "IN_PROGRESS",
    "RESOLVED",
    "DISMISSED",
  ])
  status!:
    | "OPEN"
    | "IN_PROGRESS"
    | "RESOLVED"
    | "DISMISSED";
}