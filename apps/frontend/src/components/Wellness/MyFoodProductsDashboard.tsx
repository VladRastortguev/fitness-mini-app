import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type { FormEvent } from "react";

import { apiRequest } from "../../lib/api";

import "./Wellness.css";

type NutritionBasis = "GRAM" | "MILLILITER";

type PublicationStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

type ModerationStatus =
  | "NOT_REQUIRED"
  | "NOT_SUBMITTED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

interface FoodCategory {
  id: string;
  name: string;
  slug: string;
}

interface FoodProductServing {
  id?: string;
  name: string;
  quantityInBaseUnit: string;
  isDefault: boolean;
  isActive?: boolean;
}

interface FoodProduct {
  id: string;
  categoryId: string | null;
  name: string;
  brand: string | null;
  description: string | null;

  nutritionBasis: NutritionBasis;

  caloriesPer100: string;
  proteinPer100: string;
  fatPer100: string;
  carbsPer100: string;

  publicationStatus: PublicationStatus;
  moderationStatus: ModerationStatus;

  category: FoodCategory | null;
  servings: FoodProductServing[];
}

interface FoodProductsResponse {
  items: FoodProduct[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ServingFormValue {
  id?: string;
  name: string;
  quantityInBaseUnit: string;
  isDefault: boolean;
}

interface Props {
  accessToken: string;
}

function getStatusLabel(
  product: FoodProduct,
): string {
  if (product.publicationStatus === "ARCHIVED") {
    return "Архивирован";
  }

  switch (product.moderationStatus) {
    case "PENDING":
      return "На проверке";

    case "REJECTED":
      return "Отклонён";

    case "APPROVED":
      return "Одобрен";

    case "NOT_SUBMITTED":
      return "Черновик";

    default:
      return "Черновик";
  }
}

export default function MyFoodProductsDashboard({
  accessToken,
}: Props) {
  // ---------------------------------------------------------------------------
  // Данные
  // ---------------------------------------------------------------------------

  const [products, setProducts] =
    useState<FoodProduct[]>([]);

    const [page, setPage] = useState(1);

    const [total, setTotal] = useState(0);

    const [totalPages, setTotalPages] = useState(1);

  const [categories, setCategories] =
    useState<FoodCategory[]>([]);

  // ---------------------------------------------------------------------------
  // Поля формы
  // ---------------------------------------------------------------------------

  const [editingProductId, setEditingProductId] =
    useState<string | null>(null);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");

  const [basis, setBasis] =
    useState<NutritionBasis>("GRAM");

  const [calories, setCalories] = useState("0");
  const [protein, setProtein] = useState("0");
  const [fat, setFat] = useState("0");
  const [carbs, setCarbs] = useState("0");

  const [servings, setServings] =
    useState<ServingFormValue[]>([]);

  // ---------------------------------------------------------------------------
  // Состояния интерфейса
  // ---------------------------------------------------------------------------

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ---------------------------------------------------------------------------
  // Загрузка продуктов и категорий
  // ---------------------------------------------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [productResponse, categoryResponse] =
        await Promise.all([
          apiRequest<FoodProductsResponse>(
            `/me/food-products?page=${page}&limit=20`,
            {
              accessToken,
            },
          ),

          apiRequest<FoodCategory[]>(
            "/food-categories",
            {
              accessToken,
            },
          ),
        ]);

      setTotal(productResponse.total);

      const nextTotalPages = Math.max(
        productResponse.totalPages,
        1,
      );

      setTotalPages(nextTotalPages);

      setCategories(categoryResponse);

      if (page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }

      setProducts(productResponse.items);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить личные продукты.",
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ---------------------------------------------------------------------------
  // Очистка формы
  // ---------------------------------------------------------------------------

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

  // ---------------------------------------------------------------------------
  // Добавление порции
  // ---------------------------------------------------------------------------

  function addServing() {
    setServings((current) => [
      ...current,
      {
        name: "",
        quantityInBaseUnit: "100",
        isDefault: current.length === 0,
      },
    ]);
  }

  // ---------------------------------------------------------------------------
  // Изменение порции
  // ---------------------------------------------------------------------------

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

  // ---------------------------------------------------------------------------
  // Назначение основной порции
  // ---------------------------------------------------------------------------

  function setDefaultServing(index: number) {
    setServings((current) =>
      current.map((serving, currentIndex) => ({
        ...serving,
        isDefault: currentIndex === index,
      })),
    );
  }

  // ---------------------------------------------------------------------------
  // Удаление порции из формы
  // ---------------------------------------------------------------------------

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

  // ---------------------------------------------------------------------------
  // Переключение в режим редактирования
  // ---------------------------------------------------------------------------

  function startEdit(product: FoodProduct) {
    setEditingProductId(product.id);

    setName(product.name);
    setBrand(product.brand ?? "");
    setCategoryId(product.categoryId ?? "");
    setDescription(product.description ?? "");

    setBasis(product.nutritionBasis);

    setCalories(String(product.caloriesPer100));
    setProtein(String(product.proteinPer100));
    setFat(String(product.fatPer100));
    setCarbs(String(product.carbsPer100));

    setServings(
      product.servings
        .filter((serving) => serving.isActive !== false)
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

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // ---------------------------------------------------------------------------
  // Создание или редактирование продукта
  // ---------------------------------------------------------------------------

  async function saveProduct(
    event: FormEvent<HTMLFormElement>,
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
        await apiRequest(
          `/me/food-products/${editingProductId}`,
          {
            method: "PATCH",
            accessToken,
            body: payload,
          },
        );
      } else {
        await apiRequest(
          "/me/food-products",
          {
            method: "POST",
            accessToken,
            body: payload,
          },
        );
      }

      resetForm();

      setSuccess(
        isEditing
          ? "Продукт успешно обновлён."
          : "Продукт успешно создан.",
      );

      if (page !== 1) {
        setPage(1);
      } else {
        await loadData();
      }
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

  // ---------------------------------------------------------------------------
  // Отправка продукта на модерацию
  // ---------------------------------------------------------------------------

  async function submitProduct(product: FoodProduct) {
    const confirmed = window.confirm(
      `Отправить продукт «${product.name}» на модерацию? После отправки редактирование будет недоступно до окончания проверки.`,
    );

    if (!confirmed) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/food-products/${product.id}/submit`,
        {
          method: "POST",
          accessToken,
        },
      );

      setSuccess(
        `Продукт «${product.name}» отправлен на модерацию.`,
      );

      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось отправить продукт на модерацию.",
      );
    } finally {
      setBusy(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Архивирование продукта
  // ---------------------------------------------------------------------------

  async function archiveProduct(product: FoodProduct) {
    const confirmed = window.confirm(
      `Архивировать продукт «${product.name}»?`,
    );

    if (!confirmed) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/food-products/${product.id}/archive`,
        {
          method: "POST",
          accessToken,
        },
      );

      if (editingProductId === product.id) {
        resetForm();
      }

      setSuccess(
        `Продукт «${product.name}» архивирован.`,
      );

      await loadData();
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

  // ---------------------------------------------------------------------------
  // Проверка возможности отправки на модерацию
  // ---------------------------------------------------------------------------

  function canSubmit(product: FoodProduct) {
    return (
      product.publicationStatus !== "ARCHIVED" &&
      (
        product.moderationStatus === "NOT_SUBMITTED" ||
        product.moderationStatus === "REJECTED"
      )
    );
  }

  // ---------------------------------------------------------------------------
  // Интерфейс
  // ---------------------------------------------------------------------------

  return (
    <section className="wellness-section">
      <header className="wellness-heading">
        <div>
          <span>МОЙ КАТАЛОГ</span>

          <h2>Мои продукты</h2>

          <p>
            Создавай собственные продукты, добавляй пищевую
            ценность и отправляй их на модерацию.
          </p>
        </div>
      </header>

      {error && (
        <div className="wellness-alert error">
          {error}
        </div>
      )}

      {success && (
        <div className="wellness-alert success">
          {success}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Форма создания и редактирования */}
      {/* ------------------------------------------------------------------ */}

      <div className="wellness-card">
        <h3>
          {editingProductId
            ? "Редактирование продукта"
            : "Создать продукт"}
        </h3>

        <form onSubmit={saveProduct}>
          <label>
            <span>Название продукта *</span>

            <input
              required
              minLength={2}
              maxLength={160}
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder="Например, Греческий йогурт"
            />
          </label>

          <label>
            <span>Бренд</span>

            <input
              maxLength={120}
              value={brand}
              onChange={(event) =>
                setBrand(event.target.value)
              }
              placeholder="Название производителя"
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
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              placeholder="Дополнительная информация о продукте"
              rows={3}
            />
          </label>

          <div className="wellness-form-grid">
            <label>
              <span>Пищевая ценность</span>

              <select
                value={basis}
                onChange={(event) =>
                  setBasis(
                    event.target.value as NutritionBasis,
                  )
                }
              >
                <option value="GRAM">
                  На 100 грамм
                </option>

                <option value="MILLILITER">
                  На 100 миллилитров
                </option>
              </select>
            </label>

            <label>
              <span>Калории, ккал *</span>

              <input
                required
                type="number"
                min="0"
                max="10000"
                step="0.01"
                value={calories}
                onChange={(event) =>
                  setCalories(event.target.value)
                }
              />
            </label>

            <label>
              <span>Белки, г *</span>

              <input
                required
                type="number"
                min="0"
                max="1000"
                step="0.01"
                value={protein}
                onChange={(event) =>
                  setProtein(event.target.value)
                }
              />
            </label>

            <label>
              <span>Жиры, г *</span>

              <input
                required
                type="number"
                min="0"
                max="1000"
                step="0.01"
                value={fat}
                onChange={(event) =>
                  setFat(event.target.value)
                }
              />
            </label>

            <label>
              <span>Углеводы, г *</span>

              <input
                required
                type="number"
                min="0"
                max="1000"
                step="0.01"
                value={carbs}
                onChange={(event) =>
                  setCarbs(event.target.value)
                }
              />
            </label>
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Порции продукта */}
          {/* -------------------------------------------------------------- */}

          <div>
            <h3>Порции продукта</h3>

            <p>
              Например: стакан — 200 г, столовая ложка — 15 г.
              Количество указывается в граммах или миллилитрах
              в зависимости от выбранной основы расчёта.
            </p>

            {servings.map((serving, index) => (
              <div
                key={serving.id ?? `new-${index}`}
                className="wellness-card"
                style={{ marginBottom: "10px" }}
              >
                <div className="wellness-form-grid">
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

                <label className="wellness-checkbox">
                  <input
                    type="checkbox"
                    checked={serving.isDefault}
                    onChange={() =>
                      setDefaultServing(index)
                    }
                  />

                  <span>
                    Основная порция
                  </span>
                </label>

                <button
                  type="button"
                  className="wellness-secondary"
                  onClick={() => removeServing(index)}
                  disabled={busy}
                >
                  Удалить порцию
                </button>
              </div>
            ))}

            <button
              type="button"
              className="wellness-secondary"
              onClick={addServing}
              disabled={busy || servings.length >= 20}
            >
              + Добавить порцию
            </button>
          </div>

          <div>
            <button
              type="submit"
              disabled={busy}
            >
              {busy
                ? "Сохранение..."
                : editingProductId
                  ? "Сохранить изменения"
                  : "Создать продукт"}
            </button>

            {editingProductId && (
              <button
                type="button"
                className="wellness-secondary"
                onClick={resetForm}
                disabled={busy}
                style={{ marginLeft: "8px" }}
              >
                Отмена
              </button>
            )}
          </div>
        </form>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Список личных продуктов */}
      {/* ------------------------------------------------------------------ */}

      <div className="wellness-card">
        <h3>
          Мои продукты ({total})
        </h3>

        {loading ? (
          <p>Загрузка продуктов...</p>
        ) : products.length === 0 ? (
          <p>
            У тебя пока нет собственных продуктов.
            Создай первый продукт с помощью формы выше.
          </p>
        ) : (
          <div className="wellness-list">
            {products.map((product) => (
              <article key={product.id}>
                <div>
                  <strong>{product.name}</strong>

                  <small>
                    {product.brand || "Без бренда"}
                    {product.category
                      ? ` · ${product.category.name}`
                      : ""}
                  </small>

                  <small>
                    {product.caloriesPer100} ккал ·
                    {" "}
                    Б: {product.proteinPer100} г ·
                    {" "}
                    Ж: {product.fatPer100} г ·
                    {" "}
                    У: {product.carbsPer100} г
                    {" "}
                    (
                    {product.nutritionBasis === "GRAM"
                      ? "100 г"
                      : "100 мл"}
                    )
                  </small>

                  <small>
                    Статус: {getStatusLabel(product)}
                  </small>

                  {product.description && (
                    <small>
                      {product.description}
                    </small>
                  )}

                  {product.servings.length > 0 && (
                    <small>
                      Порции:{" "}
                      {product.servings
                        .filter(
                          (serving) =>
                            serving.isActive !== false,
                        )
                        .map(
                          (serving) =>
                            `${serving.name} — ${serving.quantityInBaseUnit} ${
                              product.nutritionBasis === "GRAM"
                                ? "г"
                                : "мл"
                            }`,
                        )
                        .join(", ")}
                    </small>
                  )}
                </div>

                <div>
                  {!busy &&
                    product.publicationStatus !== "ARCHIVED" &&
                    product.moderationStatus !== "PENDING" && (
                      <button
                        type="button"
                        onClick={() => startEdit(product)}
                        disabled={busy}
                      >
                        Изменить
                      </button>
                    )}

                  {!busy && canSubmit(product) && (
                    <button
                      type="button"
                      onClick={() =>
                        void submitProduct(product)
                      }
                      disabled={busy}
                    >
                      Отправить на модерацию
                    </button>
                  )}

                  {!busy &&
                    product.publicationStatus !== "ARCHIVED" &&
                    product.moderationStatus !== "PENDING" && (
                      <button
                        type="button"
                        className="wellness-secondary"
                        onClick={() =>
                          void archiveProduct(product)
                        }
                        disabled={busy}
                      >
                        Архивировать
                      </button>
                    )}
                </div>
              </article>
            ))}
          </div>
        )}

        {total > 0 && !loading && (
          <div className="wellness-pagination">
            <button
              type="button"
              disabled={page <= 1}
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
              disabled={page >= totalPages}
              onClick={() =>
                setPage((current) => current + 1)
              }
            >
              Далее
            </button>
          </div>
        )}
      </div>
    </section>
  );
}