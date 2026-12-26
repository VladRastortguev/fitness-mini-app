import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  apiRequest,
  uploadMedia,
} from "../../lib/api";

import ExerciseEditor from "../ExerciseEditor/ExerciseEditor";

import type {
  ExerciseDictionaries,
  ExercisePayload,
  ExerciseView,
} from "../ExerciseEditor/exercise-types";

import "./ExerciseLibrary.css";

interface Props {
  accessToken: string;
}

interface ExerciseListResponse {
  items: ExerciseView[];
  total: number;
}

export default function ExerciseLibrary({
  accessToken,
}: Props) {
  const [items, setItems] = useState<ExerciseView[]>([]);

  const [dictionaries, setDictionaries] =
    useState<ExerciseDictionaries>({
      muscleGroups: [],
      equipmentItems: [],
    });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editing, setEditing] =
    useState<ExerciseView | null>(null);

  const [showEditor, setShowEditor] = useState(false);

  const [details, setDetails] =
    useState<ExerciseView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [exerciseResponse, dictionaryResponse] =
        await Promise.all([
          apiRequest<ExerciseListResponse>(
            "/exercises",
            { accessToken },
          ),

          apiRequest<ExerciseDictionaries>(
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
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const createExercise = () => {
    setEditing(null);
    setDetails(null);
    setShowEditor(true);
    setSuccess("");
  };

  const editExercise = async (item: ExerciseView) => {
    setError("");
    setSuccess("");

    try {
      const fullExercise = await apiRequest<ExerciseView>(
        `/exercises/${item.id}`,
        { accessToken },
      );

      setEditing(fullExercise);
      setDetails(fullExercise);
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
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (editing) {
        await apiRequest(
          `/me/exercises/${editing.id}`,
          {
            method: "PATCH",
            accessToken,
            body: payload,
          },
        );

        setSuccess("Упражнение обновлено.");
      } else {
        await apiRequest(
          "/me/exercises",
          {
            method: "POST",
            accessToken,
            body: payload,
          },
        );

        setSuccess("Личное упражнение создано.");
      }

      setShowEditor(false);
      setEditing(null);

      await load();
    } finally {
      setSaving(false);
    }
  };

  const submitForModeration = async (
    exercise: ExerciseView,
  ) => {
    if (
      !window.confirm(
        `Отправить упражнение «${exercise.name}» на модерацию?`,
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/exercises/${exercise.id}/submit`,
        {
          method: "POST",
          accessToken,
        },
      );

      setSuccess(
        "Упражнение отправлено на модерацию.",
      );

      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось отправить упражнение.",
      );
    }
  };

  const archiveExercise = async (
    exercise: ExerciseView,
  ) => {
    if (
      !window.confirm(
        `Архивировать упражнение «${exercise.name}»?`,
      )
    ) {
      return;
    }

    try {
      await apiRequest(
        `/me/exercises/${exercise.id}/archive`,
        {
          method: "POST",
          accessToken,
        },
      );

      setSuccess("Упражнение архивировано.");

      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось архивировать упражнение.",
      );
    }
  };

  const openDetails = async (
    exercise: ExerciseView,
  ) => {
    try {
      const result = await apiRequest<ExerciseView>(
        `/exercises/${exercise.id}`,
        { accessToken },
      );

      setDetails(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить карточку.",
      );
    }
  };

  const getStatusLabel = (exercise: ExerciseView) => {
    if (exercise.publicationStatus === "ARCHIVED") {
      return "В архиве";
    }

    switch (exercise.moderationStatus) {
      case "PENDING":
        return "На модерации";

      case "REJECTED":
        return "Отклонено";

      case "APPROVED":
        return "Одобрено";

      case "NOT_REQUIRED":
        return "Общий каталог";

      default:
        return exercise.ownerUserId
          ? "Личное"
          : "Черновик";
    }
  };

  return (
    <section className="exercise-library">
      <div className="exercise-library-heading">
        <div>
          <span>ТРЕНИРОВКИ</span>
          <h2>Библиотека упражнений</h2>
          <p>
            Выбирай упражнения из общего каталога или
            создавай собственные.
          </p>
        </div>

        <button
          type="button"
          onClick={createExercise}
        >
          Добавить упражнение
        </button>
      </div>

      {error && (
        <div className="exercise-library-message error">
          {error}
        </div>
      )}

      {success && (
        <div className="exercise-library-message success">
          {success}
        </div>
      )}

      {showEditor && (
        <ExerciseEditor
          key={editing?.id ?? "new-exercise"}
          dictionaries={dictionaries}
          initialExercise={editing}
          isSubmitting={saving}
          uploadMedia={(file) =>
            uploadMedia(file, accessToken)
          }
          onSubmit={saveExercise}
          onCancel={() => {
            setShowEditor(false);
            setEditing(null);
          }}
          submitLabel={
            editing
              ? "Сохранить изменения"
              : "Создать упражнение"
          }
        />
      )}

      {details?.moderationHistory &&
        details.moderationHistory.length > 0 && (
          <div className="exercise-library-details">
            <h3>История модерации: {details.name}</h3>

            {details.moderationHistory.map((event, index) => (
              <div key={`${event.createdAt}-${index}`}>
                <strong>
                  {event.action === "REJECTED"
                    ? "Отклонено"
                    : event.action === "APPROVED"
                      ? "Одобрено"
                      : event.action === "SUBMITTED"
                        ? "Отправлено"
                        : "Изменено"}
                </strong>

                <span>
                  {new Date(event.createdAt).toLocaleString("ru-RU")}
                </span>

                {event.comment && (
                  <p>{event.comment}</p>
                )}
              </div>
            ))}
          </div>
        )}

      {loading ? (
        <div className="exercise-library-empty">
          Загружаем упражнения...
        </div>
      ) : items.length === 0 ? (
        <div className="exercise-library-empty">
          Упражнений пока нет. Создай первое личное упражнение.
        </div>
      ) : (
        <div className="exercise-library-grid">
          {items.map((exercise) => {
            const isPersonal = exercise.ownerUserId !== null;
            const isArchived =
              exercise.publicationStatus === "ARCHIVED";

            return (
              <article
                className="exercise-library-card"
                key={exercise.id}
              >
                {exercise.media[0] && (
                  <img
                    className="exercise-library-cover"
                    src={exercise.media[0].url}
                    alt={exercise.name}
                  />
                )}

                <div className="exercise-library-card-content">
                  <div className="exercise-library-card-heading">
                    <h3>{exercise.name}</h3>

                    <span>
                      {getStatusLabel(exercise)}
                    </span>
                  </div>

                  <p>
                    {exercise.description ||
                      "Описание пока не добавлено."}
                  </p>

                  <div className="exercise-library-tags">
                    {exercise.muscleGroups.map((group) => (
                      <span key={group.id}>
                        {group.name}
                        {group.isPrimary ? " · основная" : ""}
                      </span>
                    ))}
                  </div>

                  <div className="exercise-library-card-actions">
                    <button
                      type="button"
                      onClick={() => void openDetails(exercise)}
                    >
                      Подробнее
                    </button>

                    {isPersonal && !isArchived && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void editExercise(exercise)
                          }
                        >
                          Изменить
                        </button>

                        {exercise.moderationStatus !== "PENDING" && (
                          <button
                            type="button"
                            onClick={() =>
                              void submitForModeration(exercise)
                            }
                          >
                            На модерацию
                          </button>
                        )}

                        <button
                          type="button"
                          className="danger"
                          onClick={() =>
                            void archiveExercise(exercise)
                          }
                        >
                          В архив
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}