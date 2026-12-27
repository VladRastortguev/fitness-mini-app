import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { apiRequest } from "../../lib/api";

import "./PersonalProgramEditor.css";

interface ExerciseOption {
  id: string;
  name: string;
  ownerUserId: string | null;
  publicationStatus: string;
  moderationStatus: string;
}

interface ExerciseDraft {
  exerciseId: string;
  name: string;
  sortOrder: number;

  targetSets: number | null;
  repsMin: number | null;
  repsMax: number | null;

  targetDurationSeconds: number | null;

  restSeconds: number | null;
  notes: string | null;
}

interface PersonalDay {
  id: string;
  slotNumber: number;
  weekday: string;
  title: string;
  isRestDay: boolean;
  notes: string | null;
  exercises: Array<{
    id: string;
    exerciseId: string | null;
    name: string;
    sortOrder: number;
    targetSets: number | null;
    repsMin: number | null;
    repsMax: number | null;
    targetDurationSeconds: number | null;
    restSeconds: number | null;
    notes: string | null;
  }>;
}

interface PersonalProgramResponse {
  assignmentId: string;
  programName: string;
  status: string;
  weeks: Array<{
    weekNumber: number;
    days: PersonalDay[];
  }>;
}

interface ExerciseListResponse {
  items: ExerciseOption[];
  total: number;
}

interface PersonalProgramEditorProps {
  accessToken: string;
  assignmentId: string;
  onClose: () => void;
  onSaved: () => void;
}

const WEEKDAY_LABELS: Record<string, string> = {
  MONDAY: "Понедельник",
  TUESDAY: "Вторник",
  WEDNESDAY: "Среда",
  THURSDAY: "Четверг",
  FRIDAY: "Пятница",
  SATURDAY: "Суббота",
  SUNDAY: "Воскресенье",
};

export default function PersonalProgramEditor({
  accessToken,
  assignmentId,
  onClose,
  onSaved,
}: PersonalProgramEditorProps) {
  const [program, setProgram] =
    useState<PersonalProgramResponse | null>(null);

  const [exerciseOptions, setExerciseOptions] =
    useState<ExerciseOption[]>([]);

  const [selectedDayId, setSelectedDayId] =
    useState("");

  const [title, setTitle] = useState("");

  const [notes, setNotes] = useState("");

  const [exercises, setExercises] =
    useState<ExerciseDraft[]>([]);

  const [selectedExerciseId, setSelectedExerciseId] =
    useState("");

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const allDays = useMemo(
    () =>
      program?.weeks.flatMap(
        (week) => week.days,
      ) ?? [],
    [program],
  );

  const selectedDay = allDays.find(
    (day) => day.id === selectedDayId,
  ) ?? null;

  const load = async () => {
    setLoading(true);
    setError("");

    try {
      const [programResponse, exerciseResponse] =
        await Promise.all([
          apiRequest<PersonalProgramResponse>(
            `/me/program-assignments/${assignmentId}/days`,
            {
              accessToken,
            },
          ),

          apiRequest<ExerciseListResponse>(
            "/exercises",
            {
              accessToken,
            },
          ),
        ]);

      setProgram(programResponse);

      setExerciseOptions(
        exerciseResponse.items.filter(
          (exercise) =>
            exercise.ownerUserId === null &&
            exercise.publicationStatus === "PUBLISHED" &&
            (
              exercise.moderationStatus === "APPROVED" ||
              exercise.moderationStatus === "NOT_REQUIRED"
            ),
        ),
      );

      const firstDay =
        programResponse.weeks[0]?.days[0];

      if (firstDay) {
        setSelectedDayId(firstDay.id);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить программу.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [
    accessToken,
    assignmentId,
  ]);

  useEffect(() => {
    if (!selectedDay) {
      return;
    }

    setTitle(selectedDay.title);

    setNotes(selectedDay.notes ?? "");

    setExercises(
      selectedDay.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId ?? "",
        name: exercise.name,
        sortOrder: exercise.sortOrder,

        targetSets: exercise.targetSets,
        repsMin: exercise.repsMin,
        repsMax: exercise.repsMax,

        targetDurationSeconds:
          exercise.targetDurationSeconds,

        restSeconds: exercise.restSeconds,
        notes: exercise.notes,
      })),
    );
  }, [selectedDayId, program]);

  const addExercise = () => {
    if (!selectedExerciseId) {
      return;
    }

    const option = exerciseOptions.find(
      (item) => item.id === selectedExerciseId,
    );

    if (!option) {
      return;
    }

    if (
      exercises.some(
        (item) => item.exerciseId === option.id,
      )
    ) {
      setError(
        "Это упражнение уже добавлено.",
      );

      return;
    }

    setError("");

    setExercises((current) => [
      ...current,
      {
        exerciseId: option.id,
        name: option.name,

        sortOrder: current.length,

        targetSets: 3,
        repsMin: 8,
        repsMax: 12,

        targetDurationSeconds: null,

        restSeconds: 90,
        notes: null,
      },
    ]);
  };

  const updateExercise = (
    index: number,
    patch: Partial<ExerciseDraft>,
  ) => {
    setExercises((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              ...patch,
            }
          : item,
      ),
    );
  };

  const removeExercise = (
    index: number,
  ) => {
    setExercises((current) =>
      current
        .filter(
          (_, itemIndex) => itemIndex !== index,
        )
        .map((item, itemIndex) => ({
          ...item,
          sortOrder: itemIndex,
        })),
    );
  };

  const save = async () => {
    if (!selectedDay) {
      return;
    }

    if (title.trim().length === 0) {
      setError(
        "Укажи название тренировочного дня.",
      );

      return;
    }

    if (
      !selectedDay.isRestDay &&
      exercises.length === 0
    ) {
      setError(
        "В тренировочном дне должно быть хотя бы одно упражнение.",
      );

      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/program-assignments/${assignmentId}/days/${selectedDay.id}`,
        {
          method: "PATCH",
          accessToken,
          body: {
            title,
            notes: notes || null,
          },
        },
      );

      if (!selectedDay.isRestDay) {
        await apiRequest(
          `/me/program-assignments/${assignmentId}/days/${selectedDay.id}/exercises`,
          {
            method: "PUT",
            accessToken,
            body: {
              exercises: exercises.map(
                (item) => ({
                  exerciseId: item.exerciseId,
                  sortOrder: item.sortOrder,

                  targetSets: item.targetSets,
                  repsMin: item.repsMin,
                  repsMax: item.repsMax,

                  targetDurationSeconds:
                    item.targetDurationSeconds,

                  restSeconds: item.restSeconds,

                  notes: item.notes,
                }),
              ),
            },
          },
        );
      }

      setSuccess(
        "Персональная программа обновлена.",
      );

      await load();

      onSaved();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить изменения.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="app-card personal-program-editor">
        Загружаем персональную программу...
      </section>
    );
  }

  if (!program) {
    return (
      <section className="app-card personal-program-editor">
        <p>Программа недоступна.</p>

        {error && <p>{error}</p>}

        <button onClick={onClose}>
          Назад
        </button>
      </section>
    );
  }

  return (
    <section className="app-card personal-program-editor">
      <div className="personal-editor-heading">
        <div>
          <span>MY PROGRAM</span>

          <h2>
            Редактирование программы
          </h2>

          <p>{program.programName}</p>
        </div>

        <button
          type="button"
          className="personal-editor-back"
          onClick={onClose}
        >
          Закрыть
        </button>
      </div>

      {error && (
        <div className="personal-editor-error">
          {error}
        </div>
      )}

      {success && (
        <div className="personal-editor-success">
          {success}
        </div>
      )}

      <div className="personal-editor-layout">
        <aside className="personal-editor-sidebar">
          {program.weeks.map((week) => (
            <section key={week.weekNumber}>
              <h3>Неделя {week.weekNumber}</h3>

              {week.days.map((day) => (
                <button
                  type="button"
                  key={day.id}
                  className={
                    day.id === selectedDayId
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    setSelectedDayId(day.id)
                  }
                >
                  <span>{day.slotNumber}.</span>

                  {day.title}

                  <small>
                    {WEEKDAY_LABELS[day.weekday] ?? day.weekday}
                  </small>
                </button>
              ))}
            </section>
          ))}
        </aside>

        {selectedDay && (
          <div className="personal-editor-content">
            <h3>
              {selectedDay.isRestDay
                ? "День отдыха"
                : "Тренировочный день"}
            </h3>

            <label>
              Название дня

              <input
                value={title}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
                maxLength={120}
              />
            </label>

            <label>
              Заметки

              <textarea
                value={notes}
                onChange={(event) =>
                  setNotes(event.target.value)
                }
                rows={3}
                maxLength={2000}
              />
            </label>

            {!selectedDay.isRestDay && (
              <div className="personal-editor-exercises">
                <h4>Упражнения</h4>

                <div className="personal-editor-add">
                  <select
                    value={selectedExerciseId}
                    onChange={(event) =>
                      setSelectedExerciseId(
                        event.target.value,
                      )
                    }
                  >
                    <option value="">
                      Выбрать упражнение
                    </option>

                    {exerciseOptions.map((option) => (
                      <option
                        key={option.id}
                        value={option.id}
                      >
                        {option.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={addExercise}
                  >
                    Добавить
                  </button>
                </div>

                {exercises.map((exercise, index) => (
                  <article
                    className="personal-editor-exercise"
                    key={`${exercise.exerciseId}-${index}`}
                  >
                    <div className="personal-editor-exercise-heading">
                      <strong>{exercise.name}</strong>

                      <button
                        type="button"
                        onClick={() =>
                          removeExercise(index)
                        }
                      >
                        Удалить
                      </button>
                    </div>

                    <div className="personal-editor-exercise-fields">
                      <label>
                        Подходы

                        <input
                          type="number"
                          min="1"
                          max="30"
                          value={exercise.targetSets ?? ""}
                          onChange={(event) =>
                            updateExercise(index, {
                              targetSets:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>

                      <label>
                        Повторения от

                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={exercise.repsMin ?? ""}
                          onChange={(event) =>
                            updateExercise(index, {
                              repsMin:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>

                      <label>
                        Повторения до

                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={exercise.repsMax ?? ""}
                          onChange={(event) =>
                            updateExercise(index, {
                              repsMax:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>

                      <label>
                        Длительность (сек.)

                        <input
                          type="number"
                          min="1"
                          value={
                            exercise.targetDurationSeconds ?? ""
                          }
                          onChange={(event) =>
                            updateExercise(index, {
                              targetDurationSeconds:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>

                      <label>
                        Отдых (сек.)

                        <input
                          type="number"
                          min="0"
                          max="7200"
                          value={exercise.restSeconds ?? ""}
                          onChange={(event) =>
                            updateExercise(index, {
                              restSeconds:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                    </div>

                    <label>
                      Примечание

                      <textarea
                        rows={2}
                        value={exercise.notes ?? ""}
                        onChange={(event) =>
                          updateExercise(index, {
                            notes:
                              event.target.value || null,
                          })
                        }
                      />
                    </label>
                  </article>
                ))}
              </div>
            )}

            <button
              type="button"
              className="personal-editor-save"
              disabled={busy}
              onClick={() =>
                void save()
              }
            >
              {busy
                ? "Сохраняем..."
                : "Сохранить изменения"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}