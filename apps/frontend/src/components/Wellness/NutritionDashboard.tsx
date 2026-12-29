import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { apiRequest } from "../../lib/api";

import "./Wellness.css";

interface FoodProduct {
  id: string;
  name: string;
  brand: string | null;
  nutritionBasis: "GRAM" | "MILLILITER";
  caloriesPer100: string;
  proteinPer100: string;
  fatPer100: string;
  carbsPer100: string;
  servings: Array<{
    id: string;
    name: string;
    quantityInBaseUnit: string;
    isDefault: boolean;
  }>;
}

interface FoodProductsResponse {
  items: FoodProduct[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface DiaryResponse {
  date: string;
  totals: {
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
  };
  remainingCalories: number | null;
  target: {
    targetCalories: string;
    targetProteinG: string | null;
    targetFatG: string | null;
    targetCarbsG: string | null;
  } | null;
  entries: Array<{
    id: string;
    productNameSnapshot: string;
    mealType: string;
    quantityValue: string;
    quantityUnit: string;
    caloriesKcal: string;
    proteinG: string;
    fatG: string;
    carbsG: string;
  }>;
}

interface Props {
  accessToken: string;
}

function today() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function NutritionDashboard({
  accessToken,
}: Props) {
  const [products, setProducts] =
    useState<FoodProduct[]>([]);

  const [productsPage, setProductsPage] =
    useState(1);

  const [productsTotal, setProductsTotal] =
    useState(0);

  const [productsTotalPages, setProductsTotalPages] =
    useState(1);

  const [productsLoading, setProductsLoading] =
    useState(true);

  const [diary, setDiary] =
    useState<DiaryResponse | null>(null);

  const [date, setDate] =
    useState(today());

  const [search, setSearch] = useState("");

  const [selectedProduct, setSelectedProduct] =
    useState("");

  const [quantity, setQuantity] =
    useState("100");

  const [quantityUnit, setQuantityUnit] =
    useState<"GRAM" | "MILLILITER" | "PORTION">("GRAM");

  const [servingId, setServingId] =
    useState("");

  const [mealType, setMealType] =
    useState("BREAKFAST");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selected = products.find(
    (item) => item.id === selectedProduct,
  );

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(productsPage),
        limit: "20",
      });

      if (search.trim()) {
        params.set("q", search.trim());
      }

      const response =
        await apiRequest<FoodProductsResponse>(
          `/food-products?${params.toString()}`,
          { accessToken },
        );

      setProducts(response.items);

      setProductsTotal(response.total);

      setProductsTotalPages(
        Math.max(response.totalPages, 1),
      );
    } finally {
      setProductsLoading(false);
    }
  }, [
    accessToken,
    search,
    productsPage,
  ]);

  const loadDiary = useCallback(async () => {
    const response =
      await apiRequest<DiaryResponse>(
        `/me/nutrition/diary?date=${encodeURIComponent(date)}`,
        { accessToken },
      );

    setDiary(response);
  }, [accessToken, date]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const diaryResponse =
          await apiRequest<DiaryResponse>(
            `/me/nutrition/diary?date=${encodeURIComponent(date)}`,
            { accessToken },
          );

        if (cancelled) return;

        setDiary(diaryResponse);
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Не удалось загрузить питание.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [accessToken, date]);

  useEffect(() => {
    void loadProducts().catch((requestError: unknown) => {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить продукты.",
      );
    });
  }, [loadProducts]);

  async function addEntry(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!selected) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        "/me/nutrition/diary-entries",
        {
          method: "POST",
          accessToken,
          body: {
            foodProductId: selected.id,
            servingId:
              quantityUnit === "PORTION"
                ? servingId
                : undefined,
            mealType,
            quantity: Number(quantity),
            quantityUnit,
          },
        },
      );

      await loadDiary();

      setSuccess("Продукт добавлен в дневник.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось добавить продукт.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(id: string) {
    setSaving(true);

    try {
      await apiRequest(
        `/me/nutrition/diary-entries/${id}`,
        {
          method: "DELETE",
          accessToken,
        },
      );

      await loadDiary();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось удалить запись.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="wellness-section">
      <header className="wellness-heading">
        <div>
          <span>ПИТАНИЕ</span>
          <h2>Дневник питания</h2>
          <p>Добавляй продукты и отслеживай калории и БЖУ.</p>
        </div>
      </header>

      {error && (
        <div className="wellness-alert error">{error}</div>
      )}

      {success && (
        <div className="wellness-alert success">{success}</div>
      )}

      {loading ? (
        <div className="wellness-card">Загрузка...</div>
      ) : (
        <>
          <div className="wellness-card">
            <label>
              <span>Дата дневника</span>
              <input
                type="date"
                value={date}
                onChange={(event) =>
                  setDate(event.target.value)
                }
              />
            </label>

            <div className="wellness-stats-grid">
              <div>
                <span>Калории</span>
                <strong>
                  {diary?.totals.calories ?? 0}
                </strong>
                <small>
                  {diary?.target
                    ? `из ${diary.target.targetCalories} ккал`
                    : "Цель не задана"}
                </small>
              </div>

              <div>
                <span>Белки</span>
                <strong>{diary?.totals.protein ?? 0} г</strong>
              </div>

              <div>
                <span>Жиры</span>
                <strong>{diary?.totals.fat ?? 0} г</strong>
              </div>

              <div>
                <span>Углеводы</span>
                <strong>{diary?.totals.carbs ?? 0} г</strong>
              </div>
            </div>

            {diary?.remainingCalories !== null &&
              diary?.remainingCalories !== undefined && (
                <p>
                  Остаток: {diary.remainingCalories} ккал
                </p>
              )}
          </div>

          <div className="wellness-card">
            <h3>Добавить продукт</h3>

            <form onSubmit={addEntry}>
              <label>
                <span>Поиск продукта</span>
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setProductsPage(1);
                    setSelectedProduct("");
                  }}
                  placeholder="Например, овсянка"
                />
              </label>

              <label>
                <span>Продукт</span>
                <select
                  value={selectedProduct}
                  onChange={(event) => {
                    const value = event.target.value;

                    setSelectedProduct(value);

                    const item = products.find(
                      (product) => product.id === value,
                    );

                    if (item) {
                      setQuantityUnit(
                        item.nutritionBasis,
                      );
                      setServingId(
                        item.servings.find(
                          (serving) => serving.isDefault,
                        )?.id ?? "",
                      );
                    }
                  }}
                  required
                >
                  <option value="">Выбери продукт</option>
                  {products.map((product) => (
                    <option
                      key={product.id}
                      value={product.id}
                    >
                      {product.name}
                      {product.brand
                        ? ` — ${product.brand}`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>

              <div className="wellness-pagination">
                <button
                  type="button"
                  disabled={
                    productsLoading ||
                    productsPage <= 1
                  }
                  onClick={() => {
                    setProductsPage((page) =>
                      Math.max(1, page - 1),
                    );
                    setSelectedProduct("");
                  }}
                >
                  Назад
                </button>

                <span>
                  {productsTotal} продуктов ·
                  Страница {productsPage} из {productsTotalPages}
                </span>

                <button
                  type="button"
                  disabled={
                    productsLoading ||
                    productsPage >= productsTotalPages
                  }
                  onClick={() => {
                    setProductsPage((page) => page + 1);
                    setSelectedProduct("");
                  }}
                >
                  Далее
                </button>
              </div>

              <label>
                <span>Приём пищи</span>
                <select
                  value={mealType}
                  onChange={(event) =>
                    setMealType(event.target.value)
                  }
                >
                  <option value="BREAKFAST">Завтрак</option>
                  <option value="LUNCH">Обед</option>
                  <option value="DINNER">Ужин</option>
                  <option value="SNACK">Перекус</option>
                </select>
              </label>

              {selected && (
                <>
                  <label>
                    <span>Единица количества</span>
                    <select
                      value={quantityUnit}
                      onChange={(event) =>
                        setQuantityUnit(
                          event.target.value as
                            | "GRAM"
                            | "MILLILITER"
                            | "PORTION",
                        )
                      }
                    >
                      {selected.nutritionBasis === "GRAM" ? (
                        <option value="GRAM">Граммы</option>
                      ) : (
                        <option value="MILLILITER">Миллилитры</option>
                      )}
                      {selected.servings.length > 0 && (
                        <option value="PORTION">Порции</option>
                      )}
                    </select>
                  </label>

                  {quantityUnit === "PORTION" && (
                    <label>
                      <span>Порция</span>
                      <select
                        value={servingId}
                        onChange={(event) =>
                          setServingId(event.target.value)
                        }
                        required
                      >
                        <option value="">Выбери порцию</option>
                        {selected.servings.map((serving) => (
                          <option
                            key={serving.id}
                            value={serving.id}
                          >
                            {serving.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}

              <label>
                <span>Количество</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={quantity}
                  onChange={(event) =>
                    setQuantity(event.target.value)
                  }
                  required
                />
              </label>

              <button
                type="submit"
                disabled={saving || !selected}
              >
                Добавить в дневник
              </button>
            </form>
          </div>

          <div className="wellness-card">
            <h3>Записи за день</h3>

            {diary?.entries.length ? (
              <div className="wellness-list">
                {diary.entries.map((entry) => (
                  <article key={entry.id}>
                    <div>
                      <strong>
                        {entry.productNameSnapshot}
                      </strong>
                      <small>
                        {entry.mealType} · {entry.quantityValue} {entry.quantityUnit}
                      </small>
                    </div>

                    <div>
                      <strong>{entry.caloriesKcal} ккал</strong>
                      <button
                        type="button"
                        onClick={() =>
                          void removeEntry(entry.id)
                        }
                        disabled={saving}
                      >
                        Удалить
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p>За эту дату записей пока нет.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}