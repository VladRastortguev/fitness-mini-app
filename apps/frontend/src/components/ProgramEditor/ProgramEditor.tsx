import {
  useState,
} from "react";

import type {
  FormEvent,
} from "react";

import type {
  ProgramDayDraft,
  ProgramExerciseDraft,
  ProgramExerciseOption,
  ProgramGoalType,
  ProgramDifficulty,
  ProgramWeekDraft,
  ProgramWritePayload,
  UploadedProgramMedia,
  WorkoutProgramView,
} from "./program-types";

import "./ProgramEditor.css";

interface ProgramEditorProps {
  initialProgram: WorkoutProgramView | null;

  exerciseOptions: ProgramExerciseOption[];

  isSubmitting: boolean;

  uploadCover: (
    file: File,
  ) => Promise<UploadedProgramMedia>;

  onSubmit: (
    payload: ProgramWritePayload,
  ) => Promise<void>;

  onCancel: () => void;

  submitLabel: string;
}

function createEmptyDay(
  slotNumber: number,
): ProgramDayDraft {
  return {
    slotNumber,
    title: `День ${slotNumber}`,
    isRestDay: true,
    notes: null,
    exercises: [],
  };
}

function createEmptyWeeks(
  duration: number,
): ProgramWeekDraft[] {
  return Array.from(
    { length: duration },
    (_, index) => ({
      weekNumber: index + 1,

      days: Array.from(
        { length: 7 },
        (_, dayIndex) =>
          createEmptyDay(dayIndex + 1),
      ),
    }),
  );
}

function createInitialWeeks(
  program: WorkoutProgramView | null,
): ProgramWeekDraft[] {
  if (!program || program.weeks.length === 0) {
    return createEmptyWeeks(1);
  }

  return program.weeks.map((week) => ({
    weekNumber: week.weekNumber,

    days: week.days.map((day) => ({
      slotNumber: day.slotNumber,
      title: day.title,
      isRestDay: day.isRestDay,
      notes: day.notes,

      exercises: day.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        sortOrder: exercise.sortOrder,

        targetSets: exercise.targetSets,
        repsMin: exercise.repsMin,
        repsMax: exercise.repsMax,

        targetDurationSeconds:
          exercise.targetDurationSeconds,

        restSeconds: exercise.restSeconds,
        notes: exercise.notes,
      })),
    })),
  }));
}

function toNullableNumber(
  value: string,
): number | null {
  if (value.trim() === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}

export default function ProgramEditor({
  initialProgram,
  exerciseOptions,
  isSubmitting,
  uploadCover,
  onSubmit,
  onCancel,
  submitLabel,
}: ProgramEditorProps) {
  const [name, setName] = useState(
    initialProgram?.name ?? "",
  );

  const [description, setDescription] = useState(
    initialProgram?.description ?? "",
  );

  const [goalType, setGoalType] =
    useState<ProgramGoalType>(
      initialProgram?.goalType ?? "GENERAL_FITNESS",
    );

  const [difficulty, setDifficulty] =
    useState<ProgramDifficulty>(
      initialProgram?.difficulty ?? "BEGINNER",
    );

  const [durationWeeks, setDurationWeeks] =
    useState(
      initialProgram?.durationWeeks ?? 1,
    );

  const [coverMediaId, setCoverMediaId] =
    useState<string | null>(
      initialProgram?.coverMediaId ?? null,
    );

  const [coverUrl, setCoverUrl] =
    useState(
      initialProgram?.coverMedia?.url ?? "",
    );

  const [weeks, setWeeks] = useState<ProgramWeekDraft[]>(
    () => createInitialWeeks(initialProgram),
  );

  const [uploadingCover, setUploadingCover] =
    useState(false);

  const [localError, setLocalError] =
    useState("");

  const handleDurationChange = (
    value: number,
  ) => {
    const nextDuration = Math.max(
      1,
      Math.min(52, value),
    );

    setDurationWeeks(nextDuration);

    setWeeks((current) => {
      const next = current.slice(
        0,
        nextDuration,
      );

      while (next.length < nextDuration) {
        const nextWeekNumber = next.length + 1;

        next.push({
          weekNumber: nextWeekNumber,
          days: Array.from(
            { length: 7 },
            (_, index) =>
              createEmptyDay(index + 1),
          ),
        });
      }

      return next.map((week, index) => ({
        ...week,
        weekNumber: index + 1,
      }));
    });
  };

  const updateDay = (
    weekNumber: number,
    slotNumber: number,
    nextDay: ProgramDayDraft,
  ) => {
    setWeeks((current) =>
      current.map((week) =>
        week.weekNumber !== weekNumber
          ? week
          : {
              ...week,
              days: week.days.map((day) =>
                day.slotNumber === slotNumber
                  ? nextDay
                  : day,
              ),
            },
      ),
    );
  };

  const handleCoverUpload = async (
    file: File | undefined,
  ) => {
    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setLocalError(
        "Выбери файл изображения.",
      );

      return;
    }

    setUploadingCover(true);
    setLocalError("");

    try {
      const result = await uploadCover(file);

      setCoverMediaId(result.id);
      setCoverUrl(result.url);
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? error.message
          : "Не удалось загрузить обложку.",
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    setLocalError("");

    if (name.trim().length < 2) {
      setLocalError(
        "Название программы должно содержать минимум два символа.",
      );

      return;
    }

    if (weeks.length !== durationWeeks) {
      setLocalError(
        "Количество недель не соответствует продолжительности программы.",
      );

      return;
    }

    const payload: ProgramWritePayload = {
      name: name.trim(),

      description:
        description.trim() || null,

      goalType,
      difficulty,

      durationWeeks,

      coverMediaId,

      weeks,
    };

    await onSubmit(payload);
  };

  return (
    <form
      className="program-editor"
      onSubmit={handleSubmit}
    >
      <div className="program-editor-heading">
        <div>
          <span>PROGRAM BUILDER</span>

          <h2>
            {initialProgram
              ? "Редактирование программы"
              : "Новая программа"}
          </h2>
        </div>

        <button
          type="button"
          className="program-editor-cancel"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Закрыть
        </button>
      </div>

      {localError && (
        <div className="program-editor-error">
          {localError}
        </div>
      )}

      <section className="program-editor-section">
        <h3>Основная информация</h3>

        <div className="program-editor-grid">
          <label>
            Название программы

            <input
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              maxLength={150}
              required
              placeholder="Например, Начинаем тренироваться"
            />
          </label>

          <label>
            Цель программы

            <select
              value={goalType}
              onChange={(event) =>
                setGoalType(
                  event.target.value as ProgramGoalType,
                )
              }
            >
              <option value="WEIGHT_LOSS">
                Снижение веса
              </option>

              <option value="MUSCLE_GAIN">
                Набор мышечной массы
              </option>

              <option value="MAINTAIN_WEIGHT">
                Поддержание веса
              </option>

              <option value="GENERAL_FITNESS">
                Общая физическая форма
              </option>

              <option value="STRENGTH">
                Развитие силы
              </option>
            </select>
          </label>

          <label>
            Уровень сложности

            <select
              value={difficulty}
              onChange={(event) =>
                setDifficulty(
                  event.target.value as ProgramDifficulty,
                )
              }
            >
              <option value="BEGINNER">
                Начальный
              </option>

              <option value="INTERMEDIATE">
                Средний
              </option>

              <option value="ADVANCED">
                Продвинутый
              </option>
            </select>
          </label>

          <label>
            Продолжительность

            <select
              value={durationWeeks}
              onChange={(event) =>
                handleDurationChange(
                  Number(event.target.value),
                )
              }
            >
              {Array.from(
                { length: 52 },
                (_, index) => index + 1,
              ).map((week) => (
                <option
                  key={week}
                  value={week}
                >
                  {week} нед.
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="program-editor-full">
          Описание

          <textarea
            value={description}
            onChange={(event) =>
              setDescription(event.target.value)
            }
            maxLength={5000}
            rows={4}
            placeholder="Опиши предназначение программы и её особенности."
          />
        </label>

        <label className="program-editor-full">
          Обложка программы

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={uploadingCover}
            onChange={(event) =>
              void handleCoverUpload(
                event.target.files?.[0],
              )
            }
          />
        </label>

        {uploadingCover && (
          <p>Загружаем изображение...</p>
        )}

        {coverUrl && (
          <div className="program-editor-cover">
            <img
              src={coverUrl}
              alt="Обложка программы"
            />

            <button
              type="button"
              onClick={() => {
                setCoverMediaId(null);
                setCoverUrl("");
              }}
            >
              Удалить обложку
            </button>
          </div>
        )}
      </section>

      <section className="program-editor-section">
        <div className="program-editor-week-heading">
          <div>
            <h3>Структура программы</h3>

            <p>
              Каждая неделя содержит семь обязательных слотов.
            </p>
          </div>

          <span>
            {durationWeeks} нед.
          </span>
        </div>

        {weeks.map((week) => (
          <section
            className="program-editor-week"
            key={week.weekNumber}
          >
            <h3>
              Неделя {week.weekNumber}
            </h3>

            <div className="program-editor-days">
              {week.days.map((day) => (
                <ProgramDayEditor
                  key={day.slotNumber}
                  day={day}
                  exerciseOptions={exerciseOptions}
                  onChange={(nextDay) =>
                    updateDay(
                      week.weekNumber,
                      day.slotNumber,
                      nextDay,
                    )
                  }
                />
              ))}
            </div>
          </section>
        ))}
      </section>

      <div className="program-editor-actions">
        <button
          type="button"
          className="program-editor-cancel"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Отмена
        </button>

        <button
          type="submit"
          className="program-editor-submit"
          disabled={
            isSubmitting ||
            uploadingCover
          }
        >
          {isSubmitting
            ? "Сохраняем..."
            : submitLabel}
        </button>
      </div>
    </form>
  );
}

function ProgramDayEditor({
  day,
  exerciseOptions,
  onChange,
}: {
  day: ProgramDayDraft;
  exerciseOptions: ProgramExerciseOption[];
  onChange: (day: ProgramDayDraft) => void;
}) {
  const [selectedExerciseId, setSelectedExerciseId] =
    useState(
      exerciseOptions[0]?.id ?? "",
    );

  const addExercise = () => {
    if (!selectedExerciseId) {
      return;
    }

    const exercise: ProgramExerciseDraft = {
      exerciseId: selectedExerciseId,
      sortOrder: day.exercises.length,

      targetSets: 3,
      repsMin: 8,
      repsMax: 12,

      targetDurationSeconds: null,

      restSeconds: 90,
      notes: null,
    };

    onChange({
      ...day,
      exercises: [
        ...day.exercises,
        exercise,
      ],
    });
  };

  const updateExercise = (
    index: number,
    patch: Partial<ProgramExerciseDraft>,
  ) => {
    const exercises = day.exercises.map(
      (exercise, exerciseIndex) =>
        exerciseIndex === index
          ? {
              ...exercise,
              ...patch,
            }
          : exercise,
    );

    onChange({
      ...day,
      exercises,
    });
  };

  const removeExercise = (
    index: number,
  ) => {
    const exercises = day.exercises
      .filter(
        (_, exerciseIndex) => exerciseIndex !== index,
      )
      .map((exercise, order) => ({
        ...exercise,
        sortOrder: order,
      }));

    onChange({
      ...day,
      exercises,
    });
  };

  return (
    <article className="program-day-editor">
      <div className="program-day-heading">
        <div>
          <strong>
            Слот {day.slotNumber}
          </strong>

          <span>
            {day.isRestDay
              ? "Отдых"
              : "Тренировка"}
          </span>
        </div>

        <label className="program-rest-toggle">
          <input
            type="checkbox"
            checked={day.isRestDay}
            onChange={(event) =>
              onChange({
                ...day,
                isRestDay: event.target.checked,
                exercises: event.target.checked
                  ? []
                  : day.exercises,
              })
            }
          />

          День отдыха
        </label>
      </div>

      <label>
        Название дня

        <input
          value={day.title}
          onChange={(event) =>
            onChange({
              ...day,
              title: event.target.value,
            })
          }
          maxLength={120}
        />
      </label>

      <label>
        Примечание

        <textarea
          rows={2}
          value={day.notes ?? ""}
          onChange={(event) =>
            onChange({
              ...day,
              notes: event.target.value || null,
            })
          }
          placeholder="Дополнительные инструкции"
        />
      </label>

      {!day.isRestDay && (
        <div className="program-day-exercises">
          <div className="program-day-add">
            <select
              value={selectedExerciseId}
              onChange={(event) =>
                setSelectedExerciseId(
                  event.target.value,
                )
              }
            >
              {exerciseOptions.map((exercise) => (
                <option
                  key={exercise.id}
                  value={exercise.id}
                >
                  {exercise.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={exerciseOptions.length === 0}
              onClick={addExercise}
            >
              Добавить
            </button>
          </div>

          {exerciseOptions.length === 0 && (
            <p>
              Нет доступных опубликованных упражнений.
            </p>
          )}

          {day.exercises.map((exercise, index) => {
            const option = exerciseOptions.find(
              (item) =>
                item.id === exercise.exerciseId,
            );

            return (
              <div
                className="program-day-exercise"
                key={`${exercise.exerciseId}-${index}`}
              >
                <div className="program-day-exercise-heading">
                  <strong>
                    {option?.name ?? "Упражнение"}
                  </strong>

                  <button
                    type="button"
                    onClick={() =>
                      removeExercise(index)
                    }
                  >
                    Удалить
                  </button>
                </div>

                <div className="program-day-exercise-fields">
                  <label>
                    Подходы

                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={exercise.targetSets ?? ""}
                      onChange={(event) =>
                        updateExercise(index, {
                          targetSets: toNullableNumber(
                            event.target.value,
                          ),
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
                          repsMin: toNullableNumber(
                            event.target.value,
                          ),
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
                          repsMax: toNullableNumber(
                            event.target.value,
                          ),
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
                            toNullableNumber(
                              event.target.value,
                            ),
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
                          restSeconds: toNullableNumber(
                            event.target.value,
                          ),
                        })
                      }
                    />
                  </label>
                </div>

                <label>
                  Примечание к упражнению

                  <textarea
                    rows={2}
                    value={exercise.notes ?? ""}
                    onChange={(event) =>
                      updateExercise(index, {
                        notes: event.target.value || null,
                      })
                    }
                  />
                </label>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}