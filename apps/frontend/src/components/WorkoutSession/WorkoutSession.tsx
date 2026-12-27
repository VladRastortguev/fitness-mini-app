import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type {
  FormEvent,
} from "react";

import { apiRequest } from "../../lib/api";

import "./WorkoutSession.css";

interface WorkoutSet {
  id: string;
  setNumber: number;

  plannedReps: number | null;

  completedReps: number | null;

  weightKg: string | null;

  durationSeconds: number | null;

  isCompleted: boolean;
}

interface WorkoutSessionExercise {
  id: string;

  exerciseId: string | null;

  userProgramExerciseId: string | null;

  name: string;

  sortOrder: number;

  plannedSets: number | null;

  plannedRepsMin: number | null;

  plannedRepsMax: number | null;

  plannedRestSeconds: number | null;

  plannedDurationSeconds: number | null;

  notes: string | null;

  sets: WorkoutSet[];
}

interface WorkoutSessionData {
  id: string;

  scheduledWorkoutId: string | null;

  status:
    | "IN_PROGRESS"
    | "COMPLETED"
    | "CANCELLED";

  startedAt: string;

  completedAt: string | null;

  durationSeconds: number | null;

  notes: string | null;

  exercises: WorkoutSessionExercise[];
}

interface WorkoutSessionProps {
  accessToken: string;

  sessionId: string;

  readOnly?: boolean;

  onClose: () => void;

  onChanged: () => void;
}

interface SetDraft {
  completedReps: string;
  weightKg: string;
  durationSeconds: string;
  isCompleted: boolean;
}

function formatDuration(
  seconds: number,
): string {
  const hours = Math.floor(seconds / 3600);

  const minutes = Math.floor(
    (seconds % 3600) / 60,
  );

  const remaining = seconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function getElapsedSeconds(
  startedAt: string,
): number {
  return Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(startedAt).getTime()) /
        1000,
    ),
  );
}

function createSetDraft(
  set: WorkoutSet,
): SetDraft {
  return {
    completedReps:
      set.completedReps?.toString() ?? "",

    weightKg:
      set.weightKg ?? "",

    durationSeconds:
      set.durationSeconds?.toString() ?? "",

    isCompleted: set.isCompleted,
  };
}

export default function WorkoutSession({
  accessToken,
  sessionId,
  readOnly = false,
  onClose,
  onChanged,
}: WorkoutSessionProps) {
  const [session, setSession] =
    useState<WorkoutSessionData | null>(null);

  const [drafts, setDrafts] =
    useState<Record<string, SetDraft>>({});

  const [sessionNotes, setSessionNotes] =
    useState("");

  const [elapsedSeconds, setElapsedSeconds] =
    useState(0);

  const [loading, setLoading] = useState(true);

  const [savingSetId, setSavingSetId] =
    useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  // ---------------------------------------------------------------------------
  // LOAD SESSION
  // ---------------------------------------------------------------------------

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result =
        await apiRequest<WorkoutSessionData>(
          `/me/workout-sessions/${sessionId}`,
          {
            accessToken,
          },
        );

      setSession(result);

      setSessionNotes(result.notes ?? "");

      const nextDrafts: Record<string, SetDraft> = {};

      for (const exercise of result.exercises) {
        for (const set of exercise.sets) {
          nextDrafts[set.id] =
            createSetDraft(set);
        }
      }

      setDrafts(nextDrafts);

      setElapsedSeconds(
        result.durationSeconds ??
          getElapsedSeconds(result.startedAt),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить тренировку.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    accessToken,
    sessionId,
  ]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // ---------------------------------------------------------------------------
  // TIMER
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (
      !session ||
      session.status !== "IN_PROGRESS"
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedSeconds(
        getElapsedSeconds(session.startedAt),
      );
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [
    session?.id,
    session?.status,
    session?.startedAt,
  ]);

  // ---------------------------------------------------------------------------
  // DRAFTS
  // ---------------------------------------------------------------------------

  const updateDraft = (
    setId: string,
    patch: Partial<SetDraft>,
  ) => {
    setDrafts((current) => ({
      ...current,

      [setId]: {
        ...current[setId],
        ...patch,
      },
    }));
  };

  // ---------------------------------------------------------------------------
  // SAVE SET
  // ---------------------------------------------------------------------------

  const saveSet = async (
    setId: string,
  ) => {
    const draft = drafts[setId];

    if (!draft) {
      return;
    }

    const payload: {
      completedReps: number | null;
      weightKg: string | null;
      durationSeconds: number | null;
      isCompleted: boolean;
    } = {
      completedReps:
        draft.completedReps.trim() === ""
          ? null
          : Number(draft.completedReps),

      weightKg:
        draft.weightKg.trim() === ""
          ? null
          : draft.weightKg,

      durationSeconds:
        draft.durationSeconds.trim() === ""
          ? null
          : Number(draft.durationSeconds),

      isCompleted: draft.isCompleted,
    };

    if (
      payload.completedReps !== null &&
      (
        !Number.isInteger(payload.completedReps) ||
        payload.completedReps < 0
      )
    ) {
      setError(
        "Количество повторений должно быть целым неотрицательным числом.",
      );

      return;
    }

    if (
      payload.durationSeconds !== null &&
      (
        !Number.isInteger(payload.durationSeconds) ||
        payload.durationSeconds < 1
      )
    ) {
      setError(
        "Продолжительность должна быть положительным целым числом.",
      );

      return;
    }

    if (
      payload.weightKg !== null &&
      !/^\d{1,6}(\.\d{1,2})?$/.test(
        payload.weightKg,
      )
    ) {
      setError(
        "Вес должен быть указан числом с точностью до двух знаков.",
      );

      return;
    }

    setSavingSetId(setId);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/workout-sessions/${sessionId}/sets/${setId}`,
        {
          method: "PATCH",
          accessToken,
          body: payload,
        },
      );

      await loadSession();

      setSuccess(
        "Подход сохранён.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить подход.",
      );
    } finally {
      setSavingSetId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // ADD SET
  // ---------------------------------------------------------------------------

  const addSet = async (
    exerciseId: string,
  ) => {
    setBusy(true);
    setError("");

    try {
      await apiRequest(
        `/me/workout-sessions/${sessionId}/exercises/${exerciseId}/sets`,
        {
          method: "POST",
          accessToken,
        },
      );

      await loadSession();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось добавить подход.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // SAVE NOTES
  // ---------------------------------------------------------------------------

  const saveNotes = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    setBusy(true);
    setError("");

    try {
      await apiRequest(
        `/me/workout-sessions/${sessionId}`,
        {
          method: "PATCH",
          accessToken,
          body: {
            notes: sessionNotes || null,
          },
        },
      );

      setSuccess(
        "Заметки сохранены.",
      );

      await loadSession();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить заметки.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // FINISH
  // ---------------------------------------------------------------------------

  const completeSession = async () => {
    if (
      !window.confirm(
        "Завершить тренировку? После этого изменять подходы будет нельзя.",
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiRequest(
        `/me/workout-sessions/${sessionId}/complete`,
        {
          method: "POST",
          accessToken,
        },
      );

      onChanged();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось завершить тренировку.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // CANCEL
  // ---------------------------------------------------------------------------

  const cancelSession = async () => {
    if (
      !window.confirm(
        "Прервать тренировку? Уже записанные подходы сохранятся, а занятие получит статус «Пропущена».",
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiRequest(
        `/me/workout-sessions/${sessionId}/cancel`,
        {
          method: "POST",
          accessToken,
        },
      );

      onChanged();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось прервать тренировку.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="app-card workout-session">
        Загружаем тренировку...
      </section>
    );
  }

  if (!session) {
    return (
      <section className="app-card workout-session">
        <p>Не удалось открыть тренировку.</p>

        {error && (
          <div className="workout-session-error">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
        >
          Назад
        </button>
      </section>
    );
  }

  const isEditable =
    !readOnly &&
    session.status === "IN_PROGRESS";

  const completedSets =
    session.exercises.reduce(
      (total, exercise) =>
        total +
        exercise.sets.filter(
          (set) => set.isCompleted,
        ).length,
      0,
    );

  const totalSets =
    session.exercises.reduce(
      (total, exercise) =>
        total + exercise.sets.length,
      0,
    );

  return (
    <section className="app-card workout-session">
      <div className="workout-session-header">
        <button
          type="button"
          className="workout-session-back"
          onClick={onClose}
        >
          ← Назад
        </button>

        <span
          className={`workout-session-status ${session.status.toLowerCase()}`}
        >
          {session.status === "IN_PROGRESS"
            ? "Тренировка выполняется"
            : session.status === "COMPLETED"
              ? "Тренировка завершена"
              : "Тренировка прервана"}
        </span>
      </div>

      <div className="workout-session-overview">
        <div>
          <span>TRAINING SESSION</span>

          <h2>Тренировка</h2>

          <p>
            Начало:{" "}
            {new Date(
              session.startedAt,
            ).toLocaleString("ru-RU")}
          </p>
        </div>

        <div className="workout-session-timer">
          <strong>
            {formatDuration(elapsedSeconds)}
          </strong>

          <span>Длительность</span>
        </div>
      </div>

      <div className="workout-session-stats">
        <div>
          <strong>
            {session.exercises.length}
          </strong>

          <span>Упражнений</span>
        </div>

        <div>
          <strong>{completedSets}</strong>

          <span>Выполнено подходов</span>
        </div>

        <div>
          <strong>{totalSets}</strong>

          <span>Всего подходов</span>
        </div>
      </div>

      {error && (
        <div className="workout-session-error">
          {error}
        </div>
      )}

      {success && (
        <div className="workout-session-success">
          {success}
        </div>
      )}

      <div className="workout-session-exercises">
        {session.exercises.map((exercise) => (
          <article
            className="workout-session-exercise"
            key={exercise.id}
          >
            <div className="workout-session-exercise-heading">
              <div>
                <span>
                  УПРАЖНЕНИЕ {exercise.sortOrder + 1}
                </span>

                <h3>{exercise.name}</h3>
              </div>

              <span>
                {exercise.sets.filter(
                  (set) => set.isCompleted,
                ).length}
                /
                {exercise.sets.length}
              </span>
            </div>

            <div className="workout-session-plan">
              {exercise.plannedSets !== null && (
                <span>
                  План: {exercise.plannedSets} подходов
                </span>
              )}

              {exercise.plannedRepsMin !== null && (
                <span>
                  {exercise.plannedRepsMin}
                  –
                  {exercise.plannedRepsMax} повторений
                </span>
              )}

              {exercise.plannedDurationSeconds !== null && (
                <span>
                  {exercise.plannedDurationSeconds} сек.
                </span>
              )}

              {exercise.plannedRestSeconds !== null && (
                <span>
                  Отдых {exercise.plannedRestSeconds} сек.
                </span>
              )}
            </div>

            {exercise.notes && (
              <p className="workout-session-exercise-notes">
                {exercise.notes}
              </p>
            )}

            <div className="workout-set-table">
              <div className="workout-set-table-header">
                <span>Подход</span>
                <span>Кг</span>
                <span>Повторы</span>
                <span>Сек.</span>
                <span>Готово</span>
              </div>

              {exercise.sets.map((set) => {
                const draft = drafts[set.id];

                if (!draft) {
                  return null;
                }

                return (
                  <div
                    className={`workout-set-row ${set.isCompleted ? "completed" : ""}`}
                    key={set.id}
                  >
                    <strong>
                      {set.setNumber}
                    </strong>

                    <input
                      type="number"
                      min="0"
                      step="0.25"
                      value={draft.weightKg}
                      disabled={!isEditable}
                      onChange={(event) =>
                        updateDraft(set.id, {
                          weightKg: event.target.value,
                        })
                      }
                      aria-label="Вес в килограммах"
                    />

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={draft.completedReps}
                      disabled={!isEditable}
                      onChange={(event) =>
                        updateDraft(set.id, {
                          completedReps: event.target.value,
                        })
                      }
                      aria-label="Количество повторений"
                    />

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={draft.durationSeconds}
                      disabled={!isEditable}
                      onChange={(event) =>
                        updateDraft(set.id, {
                          durationSeconds: event.target.value,
                        })
                      }
                      aria-label="Длительность в секундах"
                    />

                    <input
                      type="checkbox"
                      checked={draft.isCompleted}
                      disabled={!isEditable}
                      onChange={(event) =>
                        updateDraft(set.id, {
                          isCompleted: event.target.checked,
                        })
                      }
                      aria-label="Подход выполнен"
                    />

                    {isEditable && (
                      <button
                        type="button"
                        className="workout-set-save"
                        disabled={
                          savingSetId === set.id
                        }
                        onClick={() =>
                          void saveSet(
                            set.id,
                          )
                        }
                      >
                        {savingSetId === set.id
                          ? "..."
                          : "Сохранить"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {isEditable && (
              <button
                type="button"
                className="workout-add-set"
                disabled={busy}
                onClick={() =>
                  void addSet(exercise.id)
                }
              >
                + Добавить подход
              </button>
            )}
          </article>
        ))}
      </div>

      <form
        className="workout-session-notes"
        onSubmit={saveNotes}
      >
        <label>
          Заметки к тренировке

          <textarea
            rows={4}
            maxLength={5000}
            value={sessionNotes}
            disabled={!isEditable}
            onChange={(event) =>
              setSessionNotes(
                event.target.value,
              )
            }
            placeholder="Самочувствие, ощущения, замечания..."
          />
        </label>

        {isEditable && (
          <button
            type="submit"
            disabled={busy}
          >
            Сохранить заметки
          </button>
        )}
      </form>

      {isEditable && (
        <div className="workout-session-actions">
          <button
            type="button"
            className="workout-finish-button"
            disabled={
              busy ||
              completedSets === 0
            }
            onClick={() =>
              void completeSession()
            }
          >
            Завершить тренировку
          </button>

          <button
            type="button"
            className="workout-cancel-button"
            disabled={busy}
            onClick={() =>
              void cancelSession()
            }
          >
            Прервать тренировку
          </button>
        </div>
      )}
    </section>
  );
}