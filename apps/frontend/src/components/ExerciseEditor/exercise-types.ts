export type ExerciseDifficulty =
  | "BEGINNER"
  | "INTERMEDIATE"
  | "ADVANCED";

export type ExercisePublicationStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

export type ExerciseModerationStatus =
  | "NOT_REQUIRED"
  | "NOT_SUBMITTED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export interface MuscleGroupOption {
  id: string;
  name: string;
  slug: string;
}

export interface EquipmentOption {
  id: string;
  name: string;
  slug: string;
}

export interface ExerciseDictionaries {
  muscleGroups: MuscleGroupOption[];
  equipmentItems: EquipmentOption[];
}

export interface ExerciseMedia {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ExerciseView {
  id: string;
  name: string;
  description: string | null;
  instructions: string | null;
  difficulty: ExerciseDifficulty;
  publicationStatus: ExercisePublicationStatus;
  moderationStatus: ExerciseModerationStatus;
  ownerUserId: string | null;
  createdAt: string;
  publishedAt: string | null;
  archivedAt: string | null;

  muscleGroups: Array<{
    id: string;
    name: string;
    isPrimary: boolean;
  }>;

  equipment: Array<{
    id: string;
    name: string;
  }>;

  media: ExerciseMedia[];

  moderationHistory?: Array<{
    action: string;
    fromStatus: string | null;
    toStatus: string | null;
    comment: string | null;
    createdAt: string;
  }>;
}

export interface UploadedMedia {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface ExercisePayload {
  name: string;
  description: string | null;
  instructions: string | null;
  difficulty: ExerciseDifficulty;
  muscleGroupIds: string[];
  primaryMuscleGroupId: string;
  equipmentIds: string[];
  mediaAssetIds: string[];
  publicationStatus?: "DRAFT" | "PUBLISHED";
}