import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { adminApi } from "../../../lib/admin-api";

interface FoodProduct {
  id: string;
  categoryId: string | null;
  name: string;
  brand: string | null;
  description: string | null;

  nutritionBasis: "GRAM" | "MILLILITER";

  caloriesPer100: string;
  proteinPer100: string;
  fatPer100: string;
  carbsPer100: string;

  publicationStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED";

  servings: Array<{
    id: string;
    name: string;
    quantityInBaseUnit: string;
    isDefault: boolean;
    isActive: boolean;
  }>;
}

interface FoodCategory {
  id: string;
  name: string;
  slug: string;
}

interface ServingFormValue {
  id?: string;
  name: string;
  quantityInBaseUnit: string;
  isDefault: boolean;
}

interface FoodProductResponse {
  items: FoodProduct[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function FoodProductsPage() {
  const [items, setItems] =
    useState<FoodProduct[]>([]);

  const [statusFilter, setStatusFilter] =
    useState("");

  const [categories, setCategories] =
    useState<FoodCategory[]>([]);

  const [categoryId, setCategoryId] =
    useState("");

  const [description, setDescription] =
    useState("");

  const [servings, setServings] =
    useState<ServingFormValue[]>([]);

  const [page, setPage] = useState(1);

  const [total, setTotal] = useState(0);

  const [totalPages, setTotalPages] =
    useState(1);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");

  const [basis, setBasis] =
    useState<"GRAM" | "MILLILITER">("GRAM");

  const [calories, setCalories] = useState("0");
  const [protein, setProtein] = useState("0");
  const [fat, setFat] = useState("0");
  const [carbs, setCarbs] = useState("0");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingProductId, setEditingProductId] =
    useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });

      if (statusFilter) {
        params.set("publicationStatus", statusFilter);
      }

      const response =
        await adminApi<FoodProductResponse>(
          `/admin/food-products?${params.toString()}`,
        );

      setTotal(response.total);

      const nextTotalPages = Math.max(
        response.totalPages,
        1,
      );

      setTotalPages(nextTotalPages);

      if (page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }

      setItems(response.items);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить продукты.",
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadCategories = useCallback(
    async () => {
      try {
        const response =
          await adminApi<FoodCategory[]>(
            "/admin/food-categories",
          );

        setCategories(response);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Не удалось загрузить категории.",
        );
      }
    },
    [],
  );

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  function addServing() {
    setServings((current) => {
      if (current.length >= 20) {
        return current;
      }

      return [
        ...current,
        {
          name: "",
          quantityInBaseUnit: "100",
          isDefault: current.length === 0,
        },
      ];
    });
  }

  function updateServing(
    index: number,
    field: "name" | "quantityInBaseUnit",
    value: string,
  ) {
    setServings((current) =>
      current.map((serving, currentIndex) =>
        currentIndex === index
          ? {
              ...serving,
              [field]: value,
            }
          : serving,
      ),
    );
  }

  function setDefaultServing(index: number) {
    setServings((current) =>
      current.map((serving, currentIndex) => ({
        ...serving,
        isDefault: currentIndex === index,
      })),
    );
  }

  function removeServing(index: number) {
    setServings((current) => {
      const next = current.filter(
        (_, currentIndex) => currentIndex !== index,
      );

      if (
        next.length > 0 &&
        !next.some((serving) => serving.isDefault)
      ) {
        next[0] = {
          ...next[0],
          isDefault: true,
        };
      }

      return next;
    });
  }

  function resetForm() {
    setEditingProductId(null);

    setName("");
    setBrand("");
    setCategoryId("");
    setDescription("");

    setBasis("GRAM");

    setCalories("0");
    setProtein("0");
    setFat("0");
    setCarbs("0");

    setServings([]);
  }

  async function createProduct(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setBusy(true);
    setError("");
    setSuccess("");

    const isEditing = editingProductId !== null;

    try {
      const payload = {
        name: name.trim(),

        brand: brand.trim() || null,

        categoryId: categoryId || null,

        description: description.trim() || null,

        nutritionBasis: basis,

        caloriesPer100: Number(calories),
        proteinPer100: Number(protein),
        fatPer100: Number(fat),
        carbsPer100: Number(carbs),

        servings: servings.map((serving) => ({
          ...(serving.id
            ? { id: serving.id }
            : {}),

          name: serving.name.trim(),

          quantityInBaseUnit: Number(
            serving.quantityInBaseUnit,
          ),

          isDefault: serving.isDefault,
        })),
      };

      if (editingProductId) {
        // Обновляем существующий продукт
        await adminApi(
          `/admin/food-products/${editingProductId}`,
          {
            method: "PATCH",
            body: payload,
          },
        );
      } else {
        // Создаём новый продукт
        await adminApi("/admin/food-products", {
          method: "POST",
          body: {
            ...payload,
            publicationStatus: "DRAFT",
          },
        });
      }

      resetForm();

      setSuccess(
        isEditing
          ? "Продукт успешно обновлён."
          : "Продукт успешно создан.",
      );

      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось сохранить продукт.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function publish(product: FoodProduct) {
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await adminApi(`/admin/food-products/${product.id}`, {
        method: "PATCH",
        body: {
          publicationStatus: "PUBLISHED",
        },
      });

      setSuccess("Продукт опубликован.");

      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось опубликовать продукт.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function archive(product: FoodProduct) {
    if (
      !window.confirm(
        `Архивировать продукт «${product.name}»?`,
      )
    ) {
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
        `/admin/food-products/${product.id}/archive`,
        {
          method: "POST",
        },
      );

      setSuccess(
        result.dependencyCount > 0
          ? `Продукт архивирован. Использований в дневниках: ${result.dependencyCount}.`
          : "Продукт архивирован.",
      );

      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось архивировать продукт.",
      );
    } finally {
      setBusy(false);
    }
  }

  function startEdit(product: FoodProduct) {
    setEditingProductId(product.id);

    setName(product.name);
    setBrand(product.brand ?? "");

    setCategoryId(product.categoryId ?? "");

    setDescription(product.description ?? "");

    setBasis(product.nutritionBasis);

    setCalories(product.caloriesPer100);
    setProtein(product.proteinPer100);
    setFat(product.fatPer100);
    setCarbs(product.carbsPer100);

    setServings(
      product.servings
        .filter((serving) => serving.isActive)
        .map((serving) => ({
          id: serving.id,
          name: serving.name,
          quantityInBaseUnit: String(
            serving.quantityInBaseUnit,
          ),
          isDefault: serving.isDefault,
        })),
    );

    setError("");
    setSuccess("");
  }

  return (
    <section className="admin-content">
      <div className="admin-section-heading">
        <h2>Глобальный каталог продуктов</h2>
        <span>{total}</span>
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

      <article className="admin-section-card">
        <h3>
          {editingProductId
            ? "Редактирование продукта"
            : "Добавить продукт"}
        </h3>

        <form onSubmit={createProduct}>
          <div className="form-grid">
            <label>
              <span>Название</span>
              <input
                required
                minLength={2}
                maxLength={160}
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
              />
            </label>

            <label>
              <span>Бренд</span>
              <input
                value={brand}
                onChange={(event) =>
                  setBrand(event.target.value)
                }
              />
            </label>

            <label>
              <span>Категория</span>

              <select
                value={categoryId}
                onChange={(event) =>
                  setCategoryId(event.target.value)
                }
              >
                <option value="">
                  Без категории
                </option>

                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Описание</span>

              <textarea
                maxLength={2000}
                rows={3}
                value={description}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
                placeholder="Описание продукта"
              />
            </label>

            <label>
              <span>База расчёта</span>
              <select
                value={basis}
                onChange={(event) =>
                  setBasis(
                    event.target.value as "GRAM" | "MILLILITER",
                  )
                }
              >
                <option value="GRAM">На 100 г</option>
                <option value="MILLILITER">На 100 мл</option>
              </select>
            </label>

            <label>
              <span>Ккал на 100 единиц</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={calories}
                onChange={(event) =>
                  setCalories(event.target.value)
                }
              />
            </label>

            <label>
              <span>Белки, г</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={protein}
                onChange={(event) =>
                  setProtein(event.target.value)
                }
              />
            </label>

            <label>
              <span>Жиры, г</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={fat}
                onChange={(event) =>
                  setFat(event.target.value)
                }
              />
            </label>

            <label>
              <span>Углеводы, г</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={carbs}
                onChange={(event) =>
                  setCarbs(event.target.value)
                }
              />
            </label>
          </div>

          <div>
            <h4>Порции продукта</h4>

            <p className="admin-muted">
              Например: стакан — 200 г,
              столовая ложка — 15 г.
            </p>

            {servings.map((serving, index) => (
              <div
                key={serving.id ?? `new-${index}`}
                className="admin-section-card"
                style={{ marginBottom: "12px" }}
              >
                <div className="form-grid">
                  <label>
                    <span>Название порции</span>

                    <input
                      required
                      minLength={2}
                      maxLength={80}
                      value={serving.name}
                      onChange={(event) =>
                        updateServing(
                          index,
                          "name",
                          event.target.value,
                        )
                      }
                      placeholder="Например, Стакан"
                    />
                  </label>

                  <label>
                    <span>
                      Количество (
                        {basis === "GRAM" ? "г" : "мл"})
                    </span>

                    <input
                      required
                      type="number"
                      min="0.01"
                      max="100000"
                      step="0.01"
                      value={serving.quantityInBaseUnit}
                      onChange={(event) =>
                        updateServing(
                          index,
                          "quantityInBaseUnit",
                          event.target.value,
                        )
                      }
                    />
                  </label>
                </div>

                <label>
                  <input
                    type="checkbox"
                    checked={serving.isDefault}
                    onChange={() =>
                      setDefaultServing(index)
                    }
                  />

                  Основная порция
                </label>

                <button
                  type="button"
                  className="admin-small-button danger"
                  disabled={busy}
                  onClick={() => removeServing(index)}
                >
                  Удалить порцию
                </button>
              </div>
            ))}

            <button
              type="button"
              className="admin-small-button"
              disabled={busy || servings.length >= 20}
              onClick={addServing}
            >
              + Добавить порцию
            </button>
          </div>

          <button type="submit" disabled={busy}>
            {busy
              ? "Сохранение..."
              : editingProductId
                ? "Сохранить изменения"
                : "Создать черновик"}
          </button>

          {editingProductId && (
            <button
              type="button"
              className="admin-secondary-button"
              disabled={busy}
              onClick={resetForm}
            >
              Отмена
            </button>
          )}    
        </form>
      </article>

      <article className="admin-section-card">
        <div className="admin-section-heading">
          <h3>Список продуктов</h3>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Все статусы</option>
            <option value="DRAFT">Черновики</option>
            <option value="PUBLISHED">Опубликованные</option>
            <option value="ARCHIVED">Архив</option>
          </select>
        </div>

        {loading ? (
          <p>Загрузка...</p>
        ) : (
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Продукт</th>
                  <th>База</th>
                  <th>Ккал</th>
                  <th>Б / Ж / У</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <span className="admin-table-subtitle">
                        {item.brand || "Без бренда"}
                      </span>
                    </td>

                    <td>
                      {item.nutritionBasis === "GRAM"
                        ? "100 г"
                        : "100 мл"}
                    </td>

                    <td>{item.caloriesPer100}</td>

                    <td>
                      {item.proteinPer100} / {item.fatPer100} / {item.carbsPer100}
                    </td>

                    <td>{item.publicationStatus}</td>

                    <td>
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="admin-small-button"
                          disabled={busy}
                          onClick={() => startEdit(item)}
                        >
                          Изменить
                        </button>

                        {item.publicationStatus === "DRAFT" && (
                          <button
                            className="admin-small-button"
                            disabled={busy}
                            onClick={() => void publish(item)}
                          >
                            Опубликовать
                          </button>
                        )}

                        {item.publicationStatus !== "ARCHIVED" && (
                          <button
                            className="admin-small-button danger"
                            disabled={busy}
                            onClick={() => void archive(item)}
                          >
                            Архивировать
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {!items.length && (
                  <tr>
                    <td colSpan={6}>
                      Продукты не найдены.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="admin-pagination">
              <button
                type="button"
                className="admin-small-button"
                disabled={page <= 1 || busy}
                onClick={() =>
                  setPage((current) =>
                    Math.max(1, current - 1),
                   )
                }
              >
                Назад
              </button>

              <span>
                Страница {page} из {totalPages}
                · Всего: {total}
              </span>

              <button
                type="button"
                className="admin-small-button"
                disabled={page >= totalPages || busy}
                onClick={() =>
                  setPage((current) => current + 1)
                }
              >
                Далее
              </button>
            </div>
          </div>
        )}
      </article>
    </section>
  );
}