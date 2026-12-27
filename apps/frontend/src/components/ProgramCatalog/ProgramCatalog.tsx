import {
  useEffect,
  useState,
} from "react";

import {
  apiRequest,
  uploadMedia,
} from "../../lib/api";

import ProgramEditor from "../ProgramEditor/ProgramEditor";

import type {
  ProgramExerciseOption,
  ProgramWritePayload,
  WorkoutProgramView,
  UploadedProgramMedia,
} from "../ProgramEditor/program-types";

import "./ProgramCatalog.css";

interface ProgramListResponse {
  items: WorkoutProgramView[];
  total: number;
}

interface ExerciseListResponse {
  items: ProgramExerciseOption[];
  total: number;
}

interface ProgramCatalogProps {
  accessToken: string;
  timezone: string;
}

type CatalogTab = "catalog" | "mine";

export default function ProgramCatalog({
  accessToken,
  timezone
}: ProgramCatalogProps) {
  const [catalog, setCatalog] =
    useState<WorkoutProgramView[]>([]);

  const [mine, setMine] =
    useState<WorkoutProgramView[]>([]);

  const [exerciseOptions, setExerciseOptions] =
    useState<ProgramExerciseOption[]>([]);

  const [tab, setTab] =
    useState<CatalogTab>("catalog");

  const [search, setSearch] = useState("");

  const [goalFilter, setGoalFilter] =
    useState("");

  const [difficultyFilter, setDifficultyFilter] =
    useState("");

  const [selectedProgram, setSelectedProgram] =
    useState<WorkoutProgramView | null>(null);

  const [selectedIsMine, setSelectedIsMine] =
    useState(false);

  const [editing, setEditing] =
    useState<WorkoutProgramView | null>(null);

  const [showEditor, setShowEditor] =
    useState(false);

  const [catalogLoading, setCatalogLoading] =
    useState(true);

  const [personalLoading, setPersonalLoading] =
    useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  // ---------------------------------------------------------------------------
  // Load global catalog
  // ---------------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadCatalog = async () => {
      setCatalogLoading(true);
      setError("");

      try {
        const params = new URLSearchParams();

        if (search.trim()) {
          params.set("q", search.trim());
        }

        if (goalFilter) {
          params.set("goalType", goalFilter);
        }

        if (difficultyFilter) {
          params.set("difficulty", difficultyFilter);
        }

        const query = params.toString();

        const result = await apiRequest<ProgramListResponse>(
          `/programs${query ? `?${query}` : ""}`,
          {
            accessToken,
          },
        );

        if (!cancelled) {
          setCatalog(result.items);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить каталог программ.",
          );
        }
      } finally {
        if (!cancelled) {
          setCatalogLoading(false);
        }
      }
    };

    void loadCatalog();

    return () => {
      cancelled = true;
    };
  }, [
    accessToken,
    search,
    goalFilter,
    difficultyFilter,
  ]);

  // ---------------------------------------------------------------------------
  // Load personal programs and exercise options
  // ---------------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadPersonalData = async () => {
      setPersonalLoading(true);

      try {
        const [programResponse, exerciseResponse] =
          await Promise.all([
            apiRequest<ProgramListResponse>(
              "/me/programs",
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

        if (cancelled) {
          return;
        }

        setMine(programResponse.items);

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
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить личные программы.",
          );
        }
      } finally {
        if (!cancelled) {
          setPersonalLoading(false);
        }
      }
    };

    void loadPersonalData();

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const reloadMine = async () => {
    const response = await apiRequest<ProgramListResponse>(
      "/me/programs",
      {
        accessToken,
      },
    );

    setMine(response.items);
  };

  // ---------------------------------------------------------------------------
  // Open details
  // ---------------------------------------------------------------------------

  const openProgram = async (
    program: WorkoutProgramView,
    isMine: boolean,
  ) => {
    setError("");
    setSuccess("");

    try {
      const endpoint = isMine
        ? `/me/programs/${program.id}`
        : `/programs/${program.id}`;

      const details = await apiRequest<WorkoutProgramView>(
        endpoint,
        {
          accessToken,
        },
      );

      setSelectedProgram(details);
      setSelectedIsMine(isMine);
      setShowEditor(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось открыть программу.",
      );
    }
  };

  // ---------------------------------------------------------------------------
  // Create / update
  // ---------------------------------------------------------------------------

  const createProgram = () => {
    setEditing(null);
    setSelectedProgram(null);
    setShowEditor(true);
    setSuccess("");
    setError("");
  };

  const editProgram = () => {
    if (!selectedProgram || !selectedIsMine) {
      return;
    }

    setEditing(selectedProgram);
    setSelectedProgram(null);
    setShowEditor(true);
    setError("");
  };

  const saveProgram = async (
    payload: ProgramWritePayload,
  ) => {
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      if (editing) {
        await apiRequest(
          `/me/programs/${editing.id}`,
          {
            method: "PATCH",
            accessToken,
            body: payload,
          },
        );

        setSuccess(
          "Личная программа успешно обновлена.",
        );
      } else {
        await apiRequest(
          "/me/programs",
          {
            method: "POST",
            accessToken,
            body: payload,
          },
        );

        setSuccess(
          "Личная программа успешно создана.",
        );
      }

      setEditing(null);
      setShowEditor(false);

      await reloadMine();

      setTab("mine");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить программу.",
      );
    } finally {
      setBusy(false);
    }
  };

  const uploadCover = async (
    file: File,
  ): Promise<UploadedProgramMedia> => {
    const result = await uploadMedia(
      file,
      accessToken,
    );

    return {
      id: result.id,
      url: result.url,
    };
  };

  // ---------------------------------------------------------------------------
  // Moderation
  // ---------------------------------------------------------------------------

  const submitProgram = async () => {
    if (!selectedProgram || !selectedIsMine) {
      return;
    }

    if (
      !window.confirm(
        "Отправить программу на модерацию? После отправки редактирование будет временно недоступно.",
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/programs/${selectedProgram.id}/submit`,
        {
          method: "POST",
          accessToken,
        },
      );

      const updated = await apiRequest<WorkoutProgramView>(
        `/me/programs/${selectedProgram.id}`,
        {
          accessToken,
        },
      );

      setSelectedProgram(updated);

      await reloadMine();

      setSuccess(
        "Программа отправлена на модерацию.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось отправить программу.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Archive personal program
  // ---------------------------------------------------------------------------

  const archiveProgram = async () => {
    if (!selectedProgram || !selectedIsMine) {
      return;
    }

    if (
      !window.confirm(
        `Архивировать программу «${selectedProgram.name}»?`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/programs/${selectedProgram.id}/archive`,
        {
          method: "POST",
          accessToken,
        },
      );

      setSelectedProgram(null);

      await reloadMine();

      setSuccess(
        "Программа перемещена в архив.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось архивировать программу.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // ACTIVATE PROGRAM
  // ---------------------------------------------------------------------------

  const activateProgram = async (
    startDate: string,
    trainingWeekdays: string[],
  ) => {
    if (!selectedProgram) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        "/me/program-assignments",
        {
          method: "POST",
          accessToken,
          body: {
            programId: selectedProgram.id,
            startDate,
            trainingWeekdays,
          },
        },
      );

      setSuccess(
        "Программа успешно подключена. Твоё расписание создано.",
      );

      // Сообщаем календарю, что активное назначение изменилось.
      window.dispatchEvent(
        new Event("training:assignment-changed"),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось подключить программу.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (showEditor) {
    return (
      <section className="app-card program-catalog">
        <ProgramEditor
          key={editing?.id ?? "new-personal-program"}
          initialProgram={editing}
          exerciseOptions={exerciseOptions}
          isSubmitting={busy}
          uploadCover={uploadCover}
          onSubmit={saveProgram}
          onCancel={() => {
            setShowEditor(false);
            setEditing(null);
          }}
          submitLabel={
            editing
              ? "Сохранить программу"
              : "Создать личную программу"
          }
        />
      </section>
    );
  }

  if (selectedProgram) {
    return (
      <section className="app-card program-catalog">
        {error && (
          <div className="program-catalog-error">
            {error}
          </div>
        )}

        {success && (
          <div className="program-catalog-success">
            {success}
          </div>
        )}

        <ProgramDetails
          key={selectedProgram.id}
          program={selectedProgram}
          isMine={selectedIsMine}
          busy={busy}
          timezone={timezone}
          onBack={() => {
            setSelectedProgram(null);
            setError("");
          }}
          onEdit={editProgram}
          onSubmit={() =>
            void submitProgram()
          }
          onArchive={() =>
            void archiveProgram()
          }
          onActivate={(startDate, weekdays) =>
            void activateProgram(startDate, weekdays)
          }
        />
      </section>
    );
  }

  const displayedPrograms =
    tab === "catalog"
      ? catalog
      : mine;

  const isLoading =
    tab === "catalog"
      ? catalogLoading
      : personalLoading;

  return (
    <section className="app-card program-catalog">
      <div className="program-catalog-heading">
        <div>
          <span>TRAINING PROGRAMS</span>

          <h2>Программы тренировок</h2>

          <p>
            Выбери готовую программу или создай собственную.
          </p>
        </div>

        <button
          type="button"
          className="program-create-button"
          onClick={createProgram}
        >
          Создать программу
        </button>
      </div>

      {error && (
        <div className="program-catalog-error">
          {error}
        </div>
      )}

      {success && (
        <div className="program-catalog-success">
          {success}
        </div>
      )}

      <div className="program-catalog-tabs">
        <button
          type="button"
          className={
            tab === "catalog"
              ? "active"
              : ""
          }
          onClick={() => setTab("catalog")}
        >
          Каталог
        </button>

        <button
          type="button"
          className={
            tab === "mine"
              ? "active"
              : ""
          }
          onClick={() => setTab("mine")}
        >
          Мои программы
          <span>{mine.length}</span>
        </button>
      </div>

      {tab === "catalog" && (
        <div className="program-catalog-filters">
          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Поиск программы"
          />

          <select
            value={goalFilter}
            onChange={(event) =>
              setGoalFilter(event.target.value)
            }
          >
            <option value="">Все цели</option>

            <option value="WEIGHT_LOSS">
              Снижение веса
            </option>

            <option value="MUSCLE_GAIN">
              Набор массы
            </option>

            <option value="MAINTAIN_WEIGHT">
              Поддержание веса
            </option>

            <option value="GENERAL_FITNESS">
              Общая форма
            </option>

            <option value="STRENGTH">
              Развитие силы
            </option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(event) =>
              setDifficultyFilter(event.target.value)
            }
          >
            <option value="">Любой уровень</option>
            <option value="BEGINNER">Начальный</option>
            <option value="INTERMEDIATE">Средний</option>
            <option value="ADVANCED">Продвинутый</option>
          </select>
        </div>
      )}

      {isLoading ? (
        <div className="program-catalog-empty">
          Загружаем программы...
        </div>
      ) : displayedPrograms.length === 0 ? (
        <div className="program-catalog-empty">
          {tab === "catalog"
            ? "Подходящих опубликованных программ пока нет."
            : "Ты ещё не создал личных программ."}
        </div>
      ) : (
        <div className="program-catalog-grid">
          {displayedPrograms.map((program) => (
            <article
              className="program-catalog-card"
              key={program.id}
            >
              {program.coverMedia && (
                <img
                  src={program.coverMedia.url}
                  alt={program.name}
                />
              )}

              <div className="program-catalog-card-body">
                <div className="program-catalog-card-heading">
                  <h3>{program.name}</h3>

                  {tab === "mine" && (
                    <span
                      className={`program-status ${program.moderationStatus.toLowerCase()}`}
                    >
                      {program.moderationStatus}
                    </span>
                  )}
                </div>

                <p>
                  {program.description ||
                    "Описание отсутствует."}
                </p>

                <div className="program-catalog-meta">
                  <span>
                    {program.durationWeeks} нед.
                  </span>

                  <span>
                    {program.difficulty}
                  </span>

                  <span>
                    {program.goalType}
                  </span>
                </div>

                <button
                  type="button"
                  className="program-open-button"
                  onClick={() =>
                    void openProgram(
                      program,
                      tab === "mine",
                    )
                  }
                >
                  Подробнее
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

// =============================================================================
// PROGRAM DETAILS
// =============================================================================

function ProgramDetails({
  program,
  isMine,
  busy,
  timezone,
  onBack,
  onEdit,
  onSubmit,
  onArchive,
  onActivate,
}: {
  program: WorkoutProgramView;
  isMine: boolean;
  busy: boolean;
  timezone: string;

  onBack: () => void;
  onEdit: () => void;
  onSubmit: () => void;
  onArchive: () => void;

  onActivate: (
    startDate: string,
    weekdays: string[],
  ) => void;
}) {
  const latestModerationEvent =
    program.moderationHistory?.[0];

  return (
    <div className="program-details">
      <button
        type="button"
        className="program-back-button"
        onClick={onBack}
      >
        ← Назад к программам
      </button>

      {program.coverMedia && (
        <img
          className="program-details-cover"
          src={program.coverMedia.url}
          alt={program.name}
        />
      )}

      <div className="program-details-heading">
        <div>
          <h2>{program.name}</h2>

          <p>
            {program.description ||
              "Описание отсутствует."}
          </p>
        </div>

        <span>
          {program.publicationStatus}
        </span>
      </div>

      <div className="program-details-meta">
        <span>
          {program.durationWeeks} недель
        </span>

        <span>
          {program.difficulty}
        </span>

        <span>
          {program.goalType}
        </span>
      </div>

      <ProgramActivationForm
        program={program}
        busy={busy}
        timezone={timezone}
        isMine={isMine}
        onActivate={onActivate}
      />

      {isMine && (
        <div className="program-moderation-info">
          <strong>
            Статус модерации: {program.moderationStatus}
          </strong>

          {program.moderationStatus === "REJECTED" &&
            latestModerationEvent?.action === "REJECTED" &&
            latestModerationEvent.comment && (
              <p>
                Причина отказа: {latestModerationEvent.comment}
              </p>
            )}

          {program.moderationStatus === "PENDING" && (
            <p>
              Программа ожидает проверки администратора.
            </p>
          )}

          {program.moderationStatus === "APPROVED" && (
            <p>
              Программа одобрена и опубликована в общем каталоге.
            </p>
          )}
        </div>
      )}

      <div className="program-details-weeks">
        {program.weeks.map((week) => (
          <section
            className="program-details-week"
            key={week.id}
          >
            <h3>
              Неделя {week.weekNumber}
            </h3>

            {week.days.map((day) => (
              <article
                className="program-details-day"
                key={day.id}
              >
                <div className="program-details-day-heading">
                  <strong>
                    {day.slotNumber}. {day.title}
                  </strong>

                  <span>
                    {day.isRestDay
                      ? "Отдых"
                      : "Тренировка"}
                  </span>
                </div>

                {day.notes && (
                  <p>{day.notes}</p>
                )}

                {day.exercises.map((exercise) => (
                  <div
                    className="program-details-exercise"
                    key={exercise.id}
                  >
                    <strong>
                      {exercise.exercise?.name ??
                        "Упражнение"}
                    </strong>

                    <div>
                      {exercise.targetSets !== null &&
                        `${exercise.targetSets} подходов`}

                      {exercise.repsMin !== null &&
                        ` · ${exercise.repsMin}–${exercise.repsMax} повторений`}

                      {exercise.targetDurationSeconds !== null &&
                        ` · ${exercise.targetDurationSeconds} сек.`}

                      {exercise.restSeconds !== null &&
                        ` · отдых ${exercise.restSeconds} сек.`}
                    </div>

                    {exercise.notes && (
                      <p>{exercise.notes}</p>
                    )}
                  </div>
                ))}
              </article>
            ))}
          </section>
        ))}
      </div>

      {isMine && (
        <div className="program-details-actions">
          {program.moderationStatus !== "PENDING" &&
            program.publicationStatus !== "ARCHIVED" && (
              <button
                type="button"
                onClick={onEdit}
                disabled={busy}
              >
                Редактировать
              </button>
            )}

          {(
            program.moderationStatus === "NOT_SUBMITTED" ||
            program.moderationStatus === "REJECTED"
          ) &&
            program.publicationStatus !== "ARCHIVED" && (
              <button
                type="button"
                onClick={onSubmit}
                disabled={busy}
              >
                Отправить на модерацию
              </button>
            )}

          {program.moderationStatus !== "PENDING" &&
            program.publicationStatus !== "ARCHIVED" && (
              <button
                type="button"
                className="danger"
                onClick={onArchive}
                disabled={busy}
              >
                Архивировать
              </button>
            )}
        </div>
      )}
    </div>
  );
}

const ACTIVATION_WEEKDAYS = [
  { value: "MONDAY", label: "Понедельник" },
  { value: "TUESDAY", label: "Вторник" },
  { value: "WEDNESDAY", label: "Среда" },
  { value: "THURSDAY", label: "Четверг" },
  { value: "FRIDAY", label: "Пятница" },
  { value: "SATURDAY", label: "Суббота" },
  { value: "SUNDAY", label: "Воскресенье" },
] as const;

function getLocalDateString(
  timezone: string,
): string {
  const formatter = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  );

  const parts = formatter.formatToParts(
    new Date(),
  );

  const year = parts.find(
    (item) => item.type === "year",
  )?.value;

  const month = parts.find(
    (item) => item.type === "month",
  )?.value;

  const day = parts.find(
    (item) => item.type === "day",
  )?.value;

  if (!year || !month || !day) {
    throw new Error(
      "Не удалось определить текущую дату.",
    );
  }

  return `${year}-${month}-${day}`;
}

function getDefaultTrainingWeekdays(
  count: number,
): string[] {
  const presets: Record<number, string[]> = {
    1: ["WEDNESDAY"],
    2: ["TUESDAY", "FRIDAY"],
    3: ["MONDAY", "WEDNESDAY", "FRIDAY"],
    4: ["MONDAY", "TUESDAY", "THURSDAY", "SATURDAY"],
    5: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
    6: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
    7: [
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
      "SUNDAY",
    ],
  };

  return presets[count] ?? [];
}

function ProgramActivationForm({
  program,
  busy,
  isMine,
  timezone,
  onActivate,
}: {
  program: WorkoutProgramView;
  busy: boolean;
  isMine: boolean;
  timezone: string;

  onActivate: (
    startDate: string,
    weekdays: string[],
  ) => void;
}) {
  const today = getLocalDateString(timezone);

  const trainingCounts = program.weeks.map(
    (week) =>
      week.days.filter(
        (day) => !day.isRestDay,
      ).length,
  );

  const trainingDaysCount =
    trainingCounts[0] ?? 0;

  const consistentTrainingDays =
    trainingCounts.length > 0 &&
    trainingCounts.every(
      (count) => count === trainingDaysCount,
    );

  const [startDate, setStartDate] =
    useState(today);

  const [selectedWeekdays, setSelectedWeekdays] =
    useState<string[]>(
      () => getDefaultTrainingWeekdays(
        trainingDaysCount,
      ),
    );

  const canActivate =
    program.publicationStatus !== "ARCHIVED" &&
    (
      isMine
        ? program.moderationStatus !== "PENDING"
        : (
            program.ownerUserId === null &&
            program.publicationStatus === "PUBLISHED"
          )
    );

  const toggleWeekday = (
    weekday: string,
  ) => {
    setSelectedWeekdays((current) =>
      current.includes(weekday)
        ? current.filter(
            (item) => item !== weekday,
          )
        : [...current, weekday],
    );
  };

  if (!canActivate) {
    return null;
  }

  return (
    <section className="program-activation-form">
      <div>
        <span>NEW ASSIGNMENT</span>

        <h3>Подключить программу</h3>

        <p>
          Настрой дату начала и дни тренировок.
        </p>
      </div>

      {!consistentTrainingDays && (
        <div className="program-catalog-error">
          Количество тренировок в разных неделях
          различается. Эту программу нельзя подключить
          с единым расписанием.
        </div>
      )}

      <label>
        Дата начала программы

        <input
          type="date"
          value={startDate}
          min={today}
          onChange={(event) =>
            setStartDate(event.target.value)
          }
        />
      </label>

      <div className="program-activation-weekdays">
        <strong>
          Выбери дни тренировок
        </strong>

        <p>
          Необходимо выбрать ровно {trainingDaysCount}{" "}
          {trainingDaysCount === 1
            ? "день"
            : trainingDaysCount < 5
              ? "дня"
              : "дней"}{" "}
          в неделю.
        </p>

        {ACTIVATION_WEEKDAYS.map((day) => (
          <label
            className="program-activation-weekday"
            key={day.value}
          >
            <input
              type="checkbox"
              checked={selectedWeekdays.includes(
                day.value,
              )}
              onChange={() =>
                toggleWeekday(day.value)
              }
            />

            <span>{day.label}</span>
          </label>
        ))}
      </div>

      <div className="program-activation-footer">
        <span>
          Выбрано: {selectedWeekdays.length} / {trainingDaysCount}
        </span>

        <button
          type="button"
          disabled={
            busy ||
            !consistentTrainingDays ||
            selectedWeekdays.length !== trainingDaysCount ||
            startDate < today ||
            trainingDaysCount === 0
          }
          onClick={() =>
            onActivate(
              startDate,
              selectedWeekdays,
            )
          }
        >
          {busy
            ? "Подключаем..."
            : "Подключить программу"}
        </button>
      </div>
    </section>
  );
}