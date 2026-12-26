import {
  useEffect,
  useState,
} from "react";

import type {
  ChangeEvent,
  FormEvent,
} from "react";

import type {
  ExerciseDictionaries,
  ExerciseDifficulty,
  ExercisePayload,
  ExerciseView,
  UploadedMedia,
} from "./exercise-types";

import "./ExerciseEditor.css";

interface ExerciseEditorProps {
  dictionaries: ExerciseDictionaries;
  initialExercise?: ExerciseView | null;

  showPublicationStatus?: boolean;
  isSubmitting?: boolean;

  submitLabel?: string;

  uploadMedia: (
    file: File,
  ) => Promise<UploadedMedia>;

  onSubmit: (
    payload: ExercisePayload,
  ) => Promise<void>;

  onCancel?: () => void;
}

export default function ExerciseEditor({
  dictionaries,
  initialExercise = null,
  showPublicationStatus = false,
  isSubmitting = false,
  submitLabel = "Сохранить упражнение",
  uploadMedia,
  onSubmit,
  onCancel,
}: ExerciseEditorProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");

  const [difficulty, setDifficulty] =
    useState<ExerciseDifficulty>("BEGINNER");

  const [muscleGroupIds, setMuscleGroupIds] =
    useState<string[]>([]);

  const [primaryMuscleGroupId, setPrimaryMuscleGroupId] =
    useState("");

  const [equipmentIds, setEquipmentIds] =
    useState<string[]>([]);

  const [media, setMedia] =
    useState<UploadedMedia[]>([]);

  const [publicationStatus, setPublicationStatus] =
    useState<"DRAFT" | "PUBLISHED">("DRAFT");

  const [uploading, setUploading] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    if (!initialExercise) {
      setName("");
      setDescription("");
      setInstructions("");
      setDifficulty("BEGINNER");
      setMuscleGroupIds([]);
      setPrimaryMuscleGroupId("");
      setEquipmentIds([]);
      setMedia([]);
      setPublicationStatus("DRAFT");
      setError("");
      return;
    }

    setName(initialExercise.name);
    setDescription(initialExercise.description ?? "");
    setInstructions(initialExercise.instructions ?? "");

    setDifficulty(initialExercise.difficulty);

    const initialGroups =
      initialExercise.muscleGroups.map((item) => item.id);

    setMuscleGroupIds(initialGroups);

    setPrimaryMuscleGroupId(
      initialExercise.muscleGroups.find(
        (item) => item.isPrimary,
      )?.id ?? initialGroups[0] ?? "",
    );

    setEquipmentIds(
      initialExercise.equipment.map((item) => item.id),
    );

    setMedia(
      initialExercise.media.map((item) => ({
        id: item.id,
        originalFilename: item.originalFilename,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        url: item.url,
      })),
    );

    setPublicationStatus(
      initialExercise.publicationStatus === "PUBLISHED"
        ? "PUBLISHED"
        : "DRAFT",
    );

    setError("");
  }, [initialExercise]);

  const toggleMuscleGroup = (
    id: string,
    checked: boolean,
  ) => {
    const next = checked
      ? [...muscleGroupIds, id]
      : muscleGroupIds.filter((item) => item !== id);

    setMuscleGroupIds(next);

    if (!next.includes(primaryMuscleGroupId)) {
      setPrimaryMuscleGroupId(next[0] ?? "");
    }
  };

  const toggleEquipment = (
    id: string,
    checked: boolean,
  ) => {
    setEquipmentIds((current) =>
      checked
        ? [...current, id]
        : current.filter((item) => item !== id),
    );
  };

  const handleUpload = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(
      event.currentTarget.files ?? [],
    );

    event.currentTarget.value = "";

    if (files.length === 0) {
      return;
    }

    setUploading(true);
    setError("");

    try {
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) {
          throw new Error(
            `Файл ${file.name} превышает 8 МБ.`,
          );
        }

        const uploaded = await uploadMedia(file);

        setMedia((current) => [
          ...current,
          uploaded,
        ]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить изображение.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setError("");

    if (name.trim().length < 2) {
      setError("Укажи название упражнения.");
      return;
    }

    if (muscleGroupIds.length === 0) {
      setError("Выбери хотя бы одну группу мышц.");
      return;
    }

    if (
      !primaryMuscleGroupId ||
      !muscleGroupIds.includes(primaryMuscleGroupId)
    ) {
      setError("Выбери основную группу мышц.");
      return;
    }

    const payload: ExercisePayload = {
      name: name.trim(),
      description: description.trim() || null,
      instructions: instructions.trim() || null,
      difficulty,
      muscleGroupIds,
      primaryMuscleGroupId,
      equipmentIds,
      mediaAssetIds: media.map((item) => item.id),
      ...(showPublicationStatus
        ? { publicationStatus }
        : {}),
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить упражнение.",
      );
    }
  };

  return (
    <form
      className="exercise-editor"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div className="exercise-editor-heading">
        <h2>
          {initialExercise
            ? "Редактирование упражнения"
            : "Новое упражнение"}
        </h2>

        <p>
          Заполни описание, группы мышц и оборудование.
        </p>
      </div>

      {error && (
        <div className="exercise-editor-error">
          {error}
        </div>
      )}

      <label className="exercise-editor-field">
        <span>Название упражнения</span>

        <input
          value={name}
          onChange={(event) =>
            setName(event.target.value)
          }
          maxLength={120}
          required
          placeholder="Например, жим гантелей лёжа"
        />
      </label>

      <label className="exercise-editor-field">
        <span>Краткое описание</span>

        <textarea
          value={description}
          onChange={(event) =>
            setDescription(event.target.value)
          }
          maxLength={2000}
          rows={3}
          placeholder="Для чего предназначено упражнение?"
        />
      </label>

      <label className="exercise-editor-field">
        <span>Техника выполнения</span>

        <textarea
          value={instructions}
          onChange={(event) =>
            setInstructions(event.target.value)
          }
          maxLength={5000}
          rows={5}
          placeholder="Опиши правильную технику выполнения."
        />
      </label>

      <label className="exercise-editor-field">
        <span>Сложность</span>

        <select
          value={difficulty}
          onChange={(event) =>
            setDifficulty(
              event.target.value as ExerciseDifficulty,
            )
          }
        >
          <option value="BEGINNER">Начальный уровень</option>
          <option value="INTERMEDIATE">Средний уровень</option>
          <option value="ADVANCED">Продвинутый уровень</option>
        </select>
      </label>

      <div className="exercise-editor-section">
        <div>
          <h3>Группы мышц</h3>

          <p>
            Выбери одну или несколько групп. Одну отметь
            как основную.
          </p>
        </div>

        <div className="exercise-editor-options">
          {dictionaries.muscleGroups.map((group) => (
            <div
              className="exercise-editor-option"
              key={group.id}
            >
              <label>
                <input
                  type="checkbox"
                  checked={muscleGroupIds.includes(group.id)}
                  onChange={(event) =>
                    toggleMuscleGroup(
                      group.id,
                      event.target.checked,
                    )
                  }
                />

                <span>{group.name}</span>
              </label>

              {muscleGroupIds.includes(group.id) && (
                <label className="exercise-primary-option">
                  <input
                    type="radio"
                    name="primary-muscle-group"
                    checked={
                      primaryMuscleGroupId === group.id
                    }
                    onChange={() =>
                      setPrimaryMuscleGroupId(group.id)
                    }
                  />

                  <span>Основная</span>
                </label>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="exercise-editor-section">
        <div>
          <h3>Оборудование</h3>

          <p>
            Оставь пустым, если для упражнения не требуется
            дополнительное оборудование.
          </p>
        </div>

        <div className="exercise-editor-options">
          {dictionaries.equipmentItems.map((item) => (
            <label
              className="exercise-editor-checkbox"
              key={item.id}
            >
              <input
                type="checkbox"
                checked={equipmentIds.includes(item.id)}
                onChange={(event) =>
                  toggleEquipment(
                    item.id,
                    event.target.checked,
                  )
                }
              />

              <span>{item.name}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="exercise-editor-section">
        <div>
          <h3>Изображения</h3>

          <p>
            JPEG, PNG, WebP или GIF. До 8 МБ на изображение.
          </p>
        </div>

        <label className="exercise-upload-button">
          <span>
            {uploading
              ? "Загрузка..."
              : "Добавить изображения"}
          </span>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            disabled={uploading}
            onChange={(event) => void handleUpload(event)}
          />
        </label>

        {media.length > 0 && (
          <div className="exercise-editor-media">
            {media.map((item) => (
              <div
                className="exercise-editor-media-item"
                key={item.id}
              >
                <img
                  src={item.url}
                  alt={item.originalFilename}
                />

                <span>{item.originalFilename}</span>

                <button
                  type="button"
                  onClick={() =>
                    setMedia((current) =>
                      current.filter(
                        (mediaItem) => mediaItem.id !== item.id,
                      ),
                    )
                  }
                >
                  Убрать
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showPublicationStatus && (
        <label className="exercise-editor-field">
          <span>Публикация</span>

          <select
            value={publicationStatus}
            onChange={(event) =>
              setPublicationStatus(
                event.target.value as "DRAFT" | "PUBLISHED",
              )
            }
          >
            <option value="DRAFT">Черновик</option>
            <option value="PUBLISHED">Опубликовано</option>
          </select>
        </label>
      )}

      <div className="exercise-editor-actions">
        <button
          type="submit"
          disabled={isSubmitting || uploading}
        >
          {isSubmitting ? "Сохраняем..." : submitLabel}
        </button>

        {onCancel && (
          <button
            type="button"
            className="exercise-editor-cancel"
            onClick={onCancel}
            disabled={isSubmitting || uploading}
          >
            Отмена
          </button>
        )}
      </div>
    </form>
  );
}