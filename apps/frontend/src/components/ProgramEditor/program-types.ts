export type ProgramGoalType =
  | "WEIGHT_LOSS"
  | "MUSCLE_GAIN"
  | "MAINTAIN_WEIGHT"
  | "GENERAL_FITNESS"
  | "STRENGTH";

export type ProgramDifficulty =
  | "BEGINNER"
  | "INTERMEDIATE"
  | "ADVANCED";

export type ProgramPublicationStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

export type ProgramModerationStatus =
  | "NOT_REQUIRED"
  | "NOT_SUBMITTED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export interface ProgramExerciseOption {
  id: string;
  name: string;
  difficulty: ProgramDifficulty;
  publicationStatus: ProgramPublicationStatus;
  moderationStatus: ProgramModerationStatus;
  ownerUserId: string | null;
}

export interface ProgramExerciseDraft {
  exerciseId: string;
  sortOrder: number;

  targetSets: number | null;
  repsMin: number | null;
  repsMax: number | null;

  targetDurationSeconds: number | null;

  restSeconds: number | null;
  notes: string | null;
}

export interface ProgramDayDraft {
  slotNumber: number;
  title: string;
  isRestDay: boolean;
  notes: string | null;
  exercises: ProgramExerciseDraft[];
}

export interface ProgramWeekDraft {
  weekNumber: number;
  days: ProgramDayDraft[];
}

export interface ProgramWritePayload {
  name: string;
  description: string | null;

  goalType: ProgramGoalType;
  difficulty: ProgramDifficulty;

  durationWeeks: number;

  coverMediaId: string | null;

  weeks: ProgramWeekDraft[];
}

export interface ProgramExerciseView
  extends ProgramExerciseDraft {
  id: string;

  exercise: {
    id: string;
    name: string;
    description: string | null;
    difficulty: ProgramDifficulty;
    publicationStatus: ProgramPublicationStatus;
  } | null;
}

export interface ProgramDayView {
  id: string;
  slotNumber: number;
  title: string;
  isRestDay: boolean;
  notes: string | null;

  exercises: ProgramExerciseView[];
}

export interface ProgramWeekView {
  id: string;
  weekNumber: number;
  days: ProgramDayView[];
}

export interface ProgramCoverView {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface WorkoutProgramView {
  id: string;
  name: string;
  slug: string;
  description: string | null;

  goalType: ProgramGoalType;
  difficulty: ProgramDifficulty;

  durationWeeks: number;
  version: number;

  coverMediaId: string | null;
  coverMedia: ProgramCoverView | null;

  publicationStatus: ProgramPublicationStatus;
  moderationStatus: ProgramModerationStatus;

  ownerUserId: string | null;

  publishedAt: string | null;
  archivedAt: string | null;

  createdAt: string;
  updatedAt: string;

  weeks: ProgramWeekView[];

  moderationHistory?: Array<{
    action: string;
    fromStatus: string | null;
    toStatus: string | null;
    comment: string | null;
    createdAt: string;
  }>;
}

export interface UploadedProgramMedia {
  id: string;
  url: string;
}