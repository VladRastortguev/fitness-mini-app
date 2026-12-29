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

interface FoodProductResponse {
  items: FoodProduct[];
  total: number;
}

export default function FoodProductsPage() {
  const [items, setItems] =
    useState<FoodProduct[]>([]);

  const [statusFilter, setStatusFilter] =
    useState("");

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
      const params = new URLSearchParams();

      if (statusFilter) {
        params.set("publicationStatus", statusFilter);
      }

      const response =
        await adminApi<FoodProductResponse>(
          `/admin/food-products?${params.toString()}`,
        );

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
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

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
        name,
        brand: brand || null,
        nutritionBasis: basis,
        caloriesPer100: Number(calories),
        proteinPer100: Number(protein),
        fatPer100: Number(fat),
        carbsPer100: Number(carbs),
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
            servings: [],
            publicationStatus: "DRAFT",
          },
        });
      }

      // Очищаем форму
      setName("");
      setBrand("");
      setCalories("0");
      setProtein("0");
      setFat("0");
      setCarbs("0");

      // Выключаем режим редактирования
      setEditingProductId(null);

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
    setBasis(product.nutritionBasis);

    setCalories(product.caloriesPer100);
    setProtein(product.proteinPer100);
    setFat(product.fatPer100);
    setCarbs(product.carbsPer100);

    setError("");
    setSuccess("");
  }

  return (
    <section className="admin-content">
      <div className="admin-section-heading">
        <h2>Глобальный каталог продуктов</h2>
        <span>{items.length}</span>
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
        <h3>Добавить продукт</h3>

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

          <button type="submit" disabled={busy}>
            Создать черновик
          </button>
        </form>
      </article>

      <article className="admin-section-card">
        <div className="admin-section-heading">
          <h3>Список продуктов</h3>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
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
          </div>
        )}
      </article>
    </section>
  );
}