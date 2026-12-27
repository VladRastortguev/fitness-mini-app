export function hasActualMeasurement(
  completedReps: number | null,
  durationSeconds: number | null,
): boolean {
  return (
    completedReps !== null ||
    durationSeconds !== null
  );
}

export function canCompleteWorkout(
  completedSetCount: number,
): boolean {
  return (
    Number.isInteger(completedSetCount) &&
    completedSetCount > 0
  );
}

export function isValidWeightKg(
  value: string,
): boolean {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) {
    return false;
  }

  const weight = Number(value);

  return (
    Number.isFinite(weight) &&
    weight >= 0
  );
}

export function calculateSetProgress(
  completed: number,
  total: number,
): number {
  if (
    total <= 0 ||
    completed < 0 ||
    completed > total
  ) {
    return 0;
  }

  return Math.round(
    (completed / total) * 100,
  );
}