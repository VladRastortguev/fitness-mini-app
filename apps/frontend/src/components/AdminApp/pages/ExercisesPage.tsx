import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  adminApi,
  adminUploadMedia,
} from "../../../lib/admin-api";

import ExerciseEditor from "../../ExerciseEditor/ExerciseEditor";

import type {
  ExerciseDictionaries,
  ExercisePayload,
  ExerciseView,
} from "../../ExerciseEditor/exercise-types";

import "./ExercisesPage.css";

interface ExerciseListResponse {
  items: ExerciseView[];
  total: number;
}

interface DependencyPreview {
  exerciseId: string;
  total: number;
  counts: {
    programTemplates: number;
    userPrograms: number;
    workoutHistory: number;
  };
}

export default function ExercisesPage() {
  const [items, setItems] = useState<ExerciseView[]>([]);

  const [dictionaries, setDictionaries] =
    useState<ExerciseDictionaries>({
      muscleGroups: [],
      equipmentItems: [],
    });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [editing, setEditing] =
    useState<ExerciseView | null>(null);

  const [showEditor, setShowEditor] = useState(false);

  const [dependencies, setDependencies] =
    useState<DependencyPreview | null>(null);

  const [archiveTarget, setArchiveTarget] =
    useState<ExerciseView | null>(null);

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

      if (statusFilter) {
        params.set("publicationStatus", statusFilter);
      }

      const query = params.toString();

      const [exerciseResponse, dictionaryResponse] =
        await Promise.all([
          adminApi<ExerciseListResponse>(
            `/admin/exercises${query ? `?${query}` : ""}`,
          ),

          adminApi<ExerciseDictionaries>(
            "/exercise-dictionaries",
          ),
        ]);

      setItems(exerciseResponse.items);
      setDictionaries(dictionaryResponse);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить упражнения.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const createExercise = () => {
    setEditing(null);
    setShowEditor(true);
    setSuccess("");
    setError("");
  };

  const editExercise = async (
    exercise: ExerciseView,
  ) => {
    setError("");

    try {
      const fullExercise = await adminApi<ExerciseView>(
        `/admin/exercises/${exercise.id}`,
      );

      setEditing(fullExercise);
      setShowEditor(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось открыть упражнение.",
      );
    }
  };

  const saveExercise = async (
    payload: ExercisePayload,
  ) => {
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      if (editing) {
        await adminApi(
          `/admin/exercises/${editing.id}`,
          {
            method: "PATCH",
            body: payload,
          },
        );

        setSuccess("Упражнение обновлено.");
      } else {
        await adminApi(
          "/admin/exercises",
          {
            method: "POST",
            body: payload,
          },
        );

        setSuccess("Глобальное упражнение создано.");
      }

      setShowEditor(false);
      setEditing(null);

      await load();
    } finally {
      setBusy(false);
    }
  };

  const previewArchive = async (
    exercise: ExerciseView,
  ) => {
    setError("");
    setDependencies(null);

    try {
      const result = await adminApi<DependencyPreview>(
        `/admin/exercises/${exercise.id}/dependencies`,
      );

      setArchiveTarget(exercise);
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
        dependencyCount: number;
        taskId: string | null;
      }>(
        `/admin/exercises/${archiveTarget.id}/archive`,
        {
          method: "POST",
        },
      );

      setSuccess(
        result.dependencyCount > 0
          ? `Упражнение архивировано. Создана задача ${result.taskId}.`
          : "Упражнение архивировано. Зависимостей не найдено.",
      );

      setArchiveTarget(null);
      setDependencies(null);

      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось архивировать упражнение.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="admin-content admin-exercises-page">
      <div className="admin-exercises-heading">
        <div>
          <h2>Каталог упражнений</h2>

          <p>
            Общие упражнения, доступные пользователям приложения.
          </p>
        </div>

        <button
          className="admin-primary-button"
          onClick={createExercise}
        >
          Добавить упражнение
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
        <ExerciseEditor
          key={editing?.id ?? "new-admin-exercise"}
          dictionaries={dictionaries}
          initialExercise={editing}
          showPublicationStatus
          isSubmitting={busy}
          uploadMedia={adminUploadMedia}
          onSubmit={saveExercise}
          onCancel={() => {
            setShowEditor(false);
            setEditing(null);
          }}
          submitLabel={
            editing
              ? "Сохранить изменения"
              : "Создать глобальное упражнение"
          }
        />
      )}

      <div className="admin-exercises-filters">
        <input
          value={search}
          placeholder="Поиск по названию и описанию"
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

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

        <button
          className="admin-secondary-button"
          onClick={() => void load()}
          disabled={loading}
        >
          Обновить
        </button>
      </div>

      {archiveTarget && dependencies && (
        <div className="admin-exercise-archive-dialog">
          <h3>Архивирование упражнения</h3>

          <p>
            Ты собираешься архивировать «{archiveTarget.name}».
            Связанные записи не будут удалены.
          </p>

          <div>
            <span>В программах-шаблонах</span>
            <strong>
              {dependencies.counts.programTemplates}
            </strong>
          </div>

          <div>
            <span>В пользовательских программах</span>
            <strong>
              {dependencies.counts.userPrograms}
            </strong>
          </div>

          <div>
            <span>В истории тренировок</span>
            <strong>
              {dependencies.counts.workoutHistory}
            </strong>
          </div>

          {dependencies.total > 0 && (
            <p>
              Будет создана административная задача для
              проверки всех зависимостей.
            </p>
          )}

          <div className="admin-exercises-dialog-actions">
            <button
              className="admin-small-button danger"
              onClick={() => void confirmArchive()}
              disabled={busy}
            >
              Подтвердить архивирование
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
          Загружаем каталог...
        </div>
      ) : items.length === 0 ? (
        <div className="admin-section-card">
          Упражнений пока нет.
        </div>
      ) : (
        <div className="admin-exercises-grid">
          {items.map((exercise) => (
            <article
              className="admin-exercise-card"
              key={exercise.id}
            >
              {exercise.media[0] && (
                <img
                  src={exercise.media[0].url}
                  alt={exercise.name}
                />
              )}

              <div className="admin-exercise-card-body">
                <div className="admin-exercise-card-heading">
                  <h3>{exercise.name}</h3>
                  <span>
                    {exercise.publicationStatus}
                  </span>
                </div>

                <p>
                  {exercise.description ||
                    "Описание отсутствует."}
                </p>

                <div className="admin-exercise-tags">
                  {exercise.muscleGroups.map((group) => (
                    <span key={group.id}>
                      {group.name}
                    </span>
                  ))}
                </div>

                <div className="admin-exercise-actions">
                  <button
                    className="admin-small-button"
                    onClick={() =>
                      void editExercise(exercise)
                    }
                    disabled={busy}
                  >
                    Изменить
                  </button>

                  {exercise.publicationStatus !== "ARCHIVED" && (
                    <button
                      className="admin-small-button danger"
                      onClick={() =>
                        void previewArchive(exercise)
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

      <div className="admin-exercises-total">
        Всего найдено: {items.length}
      </div>
    </section>
  );
}