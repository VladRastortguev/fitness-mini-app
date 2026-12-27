import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  adminApi,
  adminUploadMedia,
} from "../../../lib/admin-api";

import ProgramEditor from "../../ProgramEditor/ProgramEditor";

import type {
  ProgramExerciseOption,
  ProgramWritePayload,
  WorkoutProgramView,
  UploadedProgramMedia,
} from "../../ProgramEditor/program-types";

import "./ProgramsPage.css";

interface ProgramListResponse {
  items: WorkoutProgramView[];
  total: number;
}

interface ExerciseListResponse {
  items: ProgramExerciseOption[];
  total: number;
}

interface ProgramDependencies {
  programId: string;
  total: number;

  counts: {
    templateExercises: number;
    userAssignments: number;
    userProgramExercises: number;
    scheduledWorkouts: number;
    workoutHistory: number;
  };
}

type EditablePublicationStatus =
  | "DRAFT"
  | "PUBLISHED";

export default function ProgramsPage() {
  const [items, setItems] =
    useState<WorkoutProgramView[]>([]);

  const [exerciseOptions, setExerciseOptions] =
    useState<ProgramExerciseOption[]>([]);

  const [search, setSearch] = useState("");

  const [goalFilter, setGoalFilter] =
    useState("");

  const [difficultyFilter, setDifficultyFilter] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("");

  const [editing, setEditing] =
    useState<WorkoutProgramView | null>(null);

  const [showEditor, setShowEditor] =
    useState(false);

  const [publicationStatus, setPublicationStatus] =
    useState<EditablePublicationStatus>("DRAFT");

  const [archiveTarget, setArchiveTarget] =
    useState<WorkoutProgramView | null>(null);

  const [dependencies, setDependencies] =
    useState<ProgramDependencies | null>(null);

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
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

      if (statusFilter) {
        params.set("publicationStatus", statusFilter);
      }

      const query = params.toString();

      const [programResponse, exerciseResponse] =
        await Promise.all([
          adminApi<ProgramListResponse>(
            `/admin/programs${query ? `?${query}` : ""}`,
          ),

          adminApi<ExerciseListResponse>(
            "/admin/exercises?publicationStatus=PUBLISHED",
          ),
        ]);

      setItems(programResponse.items);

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
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить программы.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    search,
    goalFilter,
    difficultyFilter,
    statusFilter,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  const createProgram = () => {
    setEditing(null);
    setPublicationStatus("DRAFT");
    setShowEditor(true);
    setError("");
    setSuccess("");
  };

  const editProgram = async (
    program: WorkoutProgramView,
  ) => {
    setError("");

    try {
      const fullProgram = await adminApi<WorkoutProgramView>(
        `/admin/programs/${program.id}`,
      );

      setEditing(fullProgram);

      setPublicationStatus(
        fullProgram.publicationStatus === "PUBLISHED"
          ? "PUBLISHED"
          : "DRAFT",
      );

      setShowEditor(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось открыть программу.",
      );
    }
  };

  const saveProgram = async (
    payload: ProgramWritePayload,
  ) => {
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const body = {
        ...payload,
        publicationStatus,
      };

      if (editing) {
        await adminApi(
          `/admin/programs/${editing.id}`,
          {
            method: "PATCH",
            body,
          },
        );

        setSuccess(
          "Программа успешно обновлена.",
        );
      } else {
        await adminApi(
          "/admin/programs",
          {
            method: "POST",
            body,
          },
        );

        setSuccess(
          "Программа успешно создана.",
        );
      }

      setShowEditor(false);
      setEditing(null);

      await load();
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
    const result = await adminUploadMedia(file);

    return {
      id: result.id,
      url: result.url,
    };
  };

  const previewArchive = async (
    program: WorkoutProgramView,
  ) => {
    setError("");
    setDependencies(null);

    try {
      const result = await adminApi<ProgramDependencies>(
        `/admin/programs/${program.id}/dependencies`,
      );

      setArchiveTarget(program);
      setDependencies(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось проверить зависимости.",
      );
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const result = await adminApi<{
        success: boolean;
        dependencyCount: number;
        taskId: string | null;
      }>(
        `/admin/programs/${archiveTarget.id}/archive`,
        {
          method: "POST",
        },
      );

      setSuccess(
        result.dependencyCount > 0
          ? `Программа архивирована. Создана задача ${result.taskId}.`
          : "Программа архивирована. Зависимостей не найдено.",
      );

      setArchiveTarget(null);
      setDependencies(null);

      await load();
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

  return (
    <section className="admin-content admin-programs-page">
      <div className="admin-programs-heading">
        <div>
          <h2>Программы тренировок</h2>

          <p>
            Управление глобальными шаблонами тренировочных программ.
          </p>
        </div>

        <button
          className="admin-primary-button"
          onClick={createProgram}
        >
          Создать программу
        </button>
      </div>

      {error && (
        <div className="admin-alert admin-alert-error">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-alert admin-alert-success">
          {success}
        </div>
      )}

      {showEditor && (
        <div className="admin-program-editor-wrapper">
          <div className="admin-program-publication">
            <label>
              Статус программы

              <select
                value={publicationStatus}
                onChange={(event) =>
                  setPublicationStatus(
                    event.target.value as EditablePublicationStatus,
                  )
                }
                disabled={busy}
              >
                <option value="DRAFT">
                  Черновик
                </option>

                <option value="PUBLISHED">
                  Опубликована
                </option>
              </select>
            </label>
          </div>

          <ProgramEditor
            key={editing?.id ?? "new-program"}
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
                : "Создать программу"
            }
          />
        </div>
      )}

      <div className="admin-programs-filters">
        <input
          value={search}
          placeholder="Поиск программ"
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        <select
          value={goalFilter}
          onChange={(event) =>
            setGoalFilter(event.target.value)
          }
        >
          <option value="">Все цели</option>
          <option value="WEIGHT_LOSS">Снижение веса</option>
          <option value="MUSCLE_GAIN">Набор массы</option>
          <option value="MAINTAIN_WEIGHT">Поддержание веса</option>
          <option value="GENERAL_FITNESS">Общая форма</option>
          <option value="STRENGTH">Сила</option>
        </select>

        <select
          value={difficultyFilter}
          onChange={(event) =>
            setDifficultyFilter(event.target.value)
          }
        >
          <option value="">Любая сложность</option>
          <option value="BEGINNER">Начальная</option>
          <option value="INTERMEDIATE">Средняя</option>
          <option value="ADVANCED">Продвинутая</option>
        </select>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value)
          }
        >
          <option value="">Все статусы</option>
          <option value="DRAFT">Черновики</option>
          <option value="PUBLISHED">Опубликованные</option>
          <option value="ARCHIVED">Архивированные</option>
        </select>
      </div>

      {archiveTarget && dependencies && (
        <div className="admin-program-archive-dialog">
          <h3>Архивирование программы</h3>

          <p>
            Программа «{archiveTarget.name}» будет исключена
            из общего каталога. Пользовательские копии и история
            тренировок сохранятся.
          </p>

          <div>
            <span>Упражнений в шаблоне</span>
            <strong>
              {dependencies.counts.templateExercises}
            </strong>
          </div>

          <div>
            <span>Пользовательских назначений</span>
            <strong>
              {dependencies.counts.userAssignments}
            </strong>
          </div>

          <div>
            <span>Пользовательских упражнений</span>
            <strong>
              {dependencies.counts.userProgramExercises}
            </strong>
          </div>

          <div>
            <span>Запланированных тренировок</span>
            <strong>
              {dependencies.counts.scheduledWorkouts}
            </strong>
          </div>

          <div>
            <span>Записей истории</span>
            <strong>
              {dependencies.counts.workoutHistory}
            </strong>
          </div>

          <div className="admin-program-dialog-actions">
            <button
              className="admin-small-button danger"
              onClick={() =>
                void confirmArchive()
              }
              disabled={busy}
            >
              Архивировать
            </button>

            <button
              className="admin-secondary-button"
              onClick={() => {
                setArchiveTarget(null);
                setDependencies(null);
              }}
              disabled={busy}
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="admin-section-card">
          Загружаем каталог программ...
        </div>
      ) : items.length === 0 ? (
        <div className="admin-section-card">
          Программы не найдены.
        </div>
      ) : (
        <div className="admin-programs-grid">
          {items.map((program) => (
            <article
              className="admin-program-card"
              key={program.id}
            >
              {program.coverMedia && (
                <img
                  src={program.coverMedia.url}
                  alt={program.name}
                />
              )}

              <div className="admin-program-card-body">
                <div className="admin-program-card-heading">
                  <h3>{program.name}</h3>

                  <span
                    className={
                      program.publicationStatus === "PUBLISHED"
                        ? "published"
                        : program.publicationStatus === "ARCHIVED"
                          ? "archived"
                          : "draft"
                    }
                  >
                    {program.publicationStatus}
                  </span>
                </div>

                <p>
                  {program.description ||
                    "Описание отсутствует."}
                </p>

                <div className="admin-program-meta">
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

                <div className="admin-program-actions">
                  {program.publicationStatus !== "ARCHIVED" && (
                    <button
                      className="admin-small-button"
                      onClick={() =>
                        void editProgram(program)
                      }
                      disabled={busy}
                    >
                      Изменить
                    </button>
                  )}

                  {program.publicationStatus !== "ARCHIVED" && (
                    <button
                      className="admin-small-button danger"
                      onClick={() =>
                        void previewArchive(program)
                      }
                      disabled={busy}
                    >
                      Архивировать
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="admin-programs-total">
        Всего найдено: {items.length}
      </div>
    </section>
  );
}