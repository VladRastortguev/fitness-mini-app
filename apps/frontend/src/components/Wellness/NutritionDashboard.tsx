import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { apiRequest } from "../../lib/api";

import "./Wellness.css";

type GoalType =
  | "WEIGHT_LOSS"
  | "MUSCLE_GAIN"
  | "MAINTAIN_WEIGHT"
  | "GENERAL_FITNESS"
  | "STRENGTH";

type MacroTargetMode = "GRAMS" | "PERCENTAGES";

type QuantityUnit = "GRAM" | "MILLILITER" | "PORTION";

type MealType =
  | "BREAKFAST"
  | "LUNCH"
  | "DINNER"
  | "SNACK";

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

interface NutritionTarget {
  calculationMethod: "MIFFLIN_ST_JEOR" | "MANUAL";
  goalType: GoalType;

  weightKgAtCalculation: string | null;
  heightCmAtCalculation: string | null;
  ageAtCalculation: number | null;

  activityFactor: string | null;
  bmrKcal: string | null;
  tdeeKcal: string | null;

  targetCalories: string;

  targetProteinG: string | null;
  targetFatG: string | null;
  targetCarbsG: string | null;

  macroTargetMode: MacroTargetMode;

  targetProteinPercent: string | number | null;
  targetFatPercent: string | number | null;
  targetCarbsPercent: string | number | null;
}

interface CalculationPreview {
  goalType: GoalType;
  weightKg: number;
  heightCm: number;
  age: number;
  activityFactor: number;
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  goalAdjustmentPercent: number;
}

interface DiaryEntry {
  id: string;
  productNameSnapshot: string;
  mealType: MealType;

  quantityValue: string;
  quantityUnit: QuantityUnit;
  servingNameSnapshot: string | null;

  caloriesKcal: string;
  proteinG: string;
  fatG: string;
  carbsG: string;

  eatenAt: string;
}

interface DiaryResponse {
  date: string;
  timezone: string;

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

  entries: DiaryEntry[];
}

type MacroPayload =
  | {
      macroTargetMode: "PERCENTAGES";
      targetProteinPercent: number;
      targetFatPercent: number;
      targetCarbsPercent: number;
    }
  | {
      macroTargetMode: "GRAMS";
      targetProteinG: number;
      targetFatG: number;
      targetCarbsG: number;
    };

interface Props {
  accessToken: string;
}

const GOALS: Array<{
  value: GoalType;
  label: string;
}> = [
  {
    value: "WEIGHT_LOSS",
    label: "Снижение веса",
  },
  {
    value: "MUSCLE_GAIN",
    label: "Набор мышечной массы",
  },
  {
    value: "MAINTAIN_WEIGHT",
    label: "Поддержание веса",
  },
  {
    value: "GENERAL_FITNESS",
    label: "Общая физическая форма",
  },
  {
    value: "STRENGTH",
    label: "Развитие силы",
  },
];

const MEALS: Array<{
  value: MealType;
  label: string;
}> = [
  { value: "BREAKFAST", label: "Завтрак" },
  { value: "LUNCH", label: "Обед" },
  { value: "DINNER", label: "Ужин" },
  { value: "SNACK", label: "Перекус" },
];

function today(): string {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function currentTime(): string {
  const date = new Date();

  return [
    String(date.getHours()).padStart(2, "0"),
    String(date.getMinutes()).padStart(2, "0"),
  ].join(":");
}

function toIsoDateTime(
  date: string,
  time: string,
): string {
  const result = new Date(`${date}T${time}:00`);

  if (Number.isNaN(result.getTime())) {
    throw new Error("Укажи корректные дату и время.");
  }

  return result.toISOString();
}

function getLocalDateTimeParts(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Не удалось определить дату записи.");
  }

  return {
    date: [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-"),

    time: [
      String(date.getHours()).padStart(2, "0"),
      String(date.getMinutes()).padStart(2, "0"),
    ].join(":"),
  };
}

function formatNumber(
  value: number | string | null | undefined,
  maximumFractionDigits = 0,
): string {
  if (value === null || value === undefined) {
    return "—";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "—";
  }

  return new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits,
  }).format(number);
}

function getGoalLabel(goal: GoalType): string {
  return (
    GOALS.find((item) => item.value === goal)?.label ??
    goal
  );
}

function getMealLabel(meal: MealType): string {
  return (
    MEALS.find((item) => item.value === meal)?.label ??
    meal
  );
}

function getQuantityLabel(entry: DiaryEntry): string {
  if (entry.quantityUnit === "PORTION") {
    return entry.servingNameSnapshot ?? "порция";
  }

  return entry.quantityUnit === "GRAM" ? "г" : "мл";
}

function getNutritionErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : "Произошла ошибка.";

  const profileErrors: Record<string, string> = {
    "PROFILE_INCOMPLETE: birthDate":
      "Для автоматического расчёта укажи дату рождения в профиле.",

    "PROFILE_INCOMPLETE: calculationSex":
      "Для автоматического расчёта укажи пол в профиле.",

    "PROFILE_INCOMPLETE: heightCm":
      "Для автоматического расчёта укажи рост в профиле.",

    "PROFILE_INCOMPLETE: activityLevel":
      "Для автоматического расчёта укажи уровень активности в профиле.",

    "PROFILE_INCOMPLETE: weight":
      "Для автоматического расчёта добавь измерение веса в разделе прогресса.",
  };

  if (profileErrors[message]) {
    return profileErrors[message];
  }

  if (
    message.includes("Automatic calculation is unavailable")
  ) {
    return "Автоматический расчёт недоступен для этого возраста. Используй ручную настройку цели.";
  }

  if (
    message.includes("outside the configured safe product range")
  ) {
    return "Расчётная цель вышла за допустимый диапазон. Проверь данные профиля или используй ручную настройку.";
  }

  return message;
}

export default function NutritionDashboard({
  accessToken,
}: Props) {
  // ==================================================
  // Общие состояния
  // ==================================================

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [saving, setSaving] = useState(false);

  // ==================================================
  // Каталог продуктов
  // ==================================================

  const [products, setProducts] = useState<FoodProduct[]>([]);

  const [productsPage, setProductsPage] = useState(1);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsTotalPages, setProductsTotalPages] =
    useState(1);

  const [productsLoading, setProductsLoading] =
    useState(true);

  const [search, setSearch] = useState("");
  const [selectedProduct, setSelectedProduct] =
    useState("");

  const [quantity, setQuantity] = useState("100");

  const [quantityUnit, setQuantityUnit] =
    useState<QuantityUnit>("GRAM");

  const [servingId, setServingId] = useState("");

  const [mealType, setMealType] =
    useState<MealType>("BREAKFAST");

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
  }, [accessToken, search, productsPage]);

  useEffect(() => {
    void loadProducts().catch((requestError: unknown) => {
      setError(getNutritionErrorMessage(requestError));
    });
  }, [loadProducts]);

  // ==================================================
  // Дневник питания
  // ==================================================

  const [diary, setDiary] =
    useState<DiaryResponse | null>(null);

  const [date, setDate] = useState(today());
  const [eatenTime, setEatenTime] = useState(currentTime());

  const [loading, setLoading] = useState(true);

  const diaryRequestId = useRef(0);

  const loadDiary = useCallback(async () => {
    const requestId = ++diaryRequestId.current;

    const response =
      await apiRequest<DiaryResponse>(
        `/me/nutrition/diary?date=${encodeURIComponent(date)}`,
        { accessToken },
      );

    if (requestId === diaryRequestId.current) {
      setDiary(response);
    }

    return response;
  }, [accessToken, date]);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    void loadDiary()
      .catch((requestError: unknown) => {
        if (active) {
          setError(getNutritionErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      diaryRequestId.current += 1;
    };
  }, [loadDiary]);

  // ==================================================
  // Цель питания
  // ==================================================

  const [target, setTarget] =
    useState<NutritionTarget | null>(null);

  const [targetLoading, setTargetLoading] =
    useState(true);

  const [targetSaving, setTargetSaving] =
    useState(false);

  const [previewLoading, setPreviewLoading] =
    useState(false);

  const [preview, setPreview] =
    useState<CalculationPreview | null>(null);

  const [goalType, setGoalType] =
    useState<GoalType>("GENERAL_FITNESS");

  const [manualCalories, setManualCalories] =
    useState("");

  const [macroTargetMode, setMacroTargetMode] =
    useState<MacroTargetMode>("PERCENTAGES");

  const [proteinValue, setProteinValue] =
    useState("30");

  const [fatValue, setFatValue] =
    useState("30");

  const [carbsValue, setCarbsValue] =
    useState("40");

  function syncTargetForm(value: NutritionTarget) {
    setGoalType(value.goalType);
    setManualCalories(value.targetCalories);
    setMacroTargetMode(value.macroTargetMode);

    if (value.macroTargetMode === "PERCENTAGES") {
      setProteinValue(
        String(value.targetProteinPercent ?? "30"),
      );

      setFatValue(
        String(value.targetFatPercent ?? "30"),
      );

      setCarbsValue(
        String(value.targetCarbsPercent ?? "40"),
      );
    } else {
      setProteinValue(value.targetProteinG ?? "");
      setFatValue(value.targetFatG ?? "");
      setCarbsValue(value.targetCarbsG ?? "");
    }
  }

  useEffect(() => {
    let active = true;

    setTargetLoading(true);

    void apiRequest<NutritionTarget | null>(
      "/me/nutrition-targets/current",
      { accessToken },
    )
      .then((response) => {
        if (!active) return;

        setTarget(response);

        if (response) {
          syncTargetForm(response);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getNutritionErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) {
          setTargetLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  const macroNumbers = [
    Number(proteinValue),
    Number(fatValue),
    Number(carbsValue),
  ];

  const macroPercentTotal = macroNumbers.reduce(
    (sum, value) => sum + value,
    0,
  );

  const macroMaximum =
    macroTargetMode === "PERCENTAGES" ? 100 : 1000;

  const macroInputsValid = [
    proteinValue,
    fatValue,
    carbsValue,
  ].every((value) => {
    const number = Number(value);

    return (
      value.trim() !== "" &&
      Number.isFinite(number) &&
      number >= 0 &&
      number <= macroMaximum
    );
  });

  const macroPercentagesValid =
    macroTargetMode !== "PERCENTAGES" ||
    Math.abs(macroPercentTotal - 100) <= 0.01;

  const canSaveMacros =
    macroInputsValid && macroPercentagesValid;

  function buildMacroPayload(): MacroPayload {
    if (!macroInputsValid) {
      throw new Error(
        "Проверь значения белков, жиров и углеводов.",
      );
    }

    if (
      macroTargetMode === "PERCENTAGES" &&
      !macroPercentagesValid
    ) {
      throw new Error(
        `Сумма процентов БЖУ должна составлять 100%. Сейчас: ${formatNumber(macroPercentTotal, 2)}%.`,
      );
    }

    if (macroTargetMode === "PERCENTAGES") {
      return {
        macroTargetMode: "PERCENTAGES",
        targetProteinPercent: Number(proteinValue),
        targetFatPercent: Number(fatValue),
        targetCarbsPercent: Number(carbsValue),
      };
    }

    return {
      macroTargetMode: "GRAMS",
      targetProteinG: Number(proteinValue),
      targetFatG: Number(fatValue),
      targetCarbsG: Number(carbsValue),
    };
  }

  async function previewTarget() {
    setPreviewLoading(true);
    setError("");
    setSuccess("");
    setPreview(null);

    try {
      const response =
        await apiRequest<CalculationPreview>(
          "/me/nutrition-targets/calculate",
          {
            method: "POST",
            accessToken,
            body: { goalType },
          },
        );

      setPreview(response);

      setManualCalories(
        String(Math.round(response.targetCalories)),
      );
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function saveAutomaticTarget() {
    if (!preview) return;

    setTargetSaving(true);
    setError("");
    setSuccess("");

    try {
      const macros = buildMacroPayload();

      const response =
        await apiRequest<NutritionTarget>(
          "/me/nutrition-targets/confirm",
          {
            method: "POST",
            accessToken,
            body: {
              goalType,
              macros,
            },
          },
        );

      setTarget(response);
      syncTargetForm(response);
      setPreview(null);

      setSuccess("Цель питания сохранена.");
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    } finally {
      setTargetSaving(false);
    }
  }

  async function saveManualTarget() {
    setTargetSaving(true);
    setError("");
    setSuccess("");

    try {
      const calories = Number(manualCalories);

      if (
        !Number.isFinite(calories) ||
        calories < 500 ||
        calories > 10000
      ) {
        throw new Error(
          "Укажи калорийность от 500 до 10000 ккал.",
        );
      }

      const macros = buildMacroPayload();

      const response =
        await apiRequest<NutritionTarget>(
          "/me/nutrition-targets/manual",
          {
            method: "PUT",
            accessToken,
            body: {
              targetCalories: calories,
              goalType,
              macros,
            },
          },
        );

      setTarget(response);
      syncTargetForm(response);
      setPreview(null);

      setSuccess("Ручная цель питания сохранена.");
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    } finally {
      setTargetSaving(false);
    }
  }

  // ==================================================
  // Добавление записи в дневник
  // ==================================================

  async function addEntry(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!selected) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const quantityNumber = Number(quantity);

      if (
        !Number.isFinite(quantityNumber) ||
        quantityNumber <= 0
      ) {
        throw new Error("Укажи корректное количество.");
      }

      if (
        quantityUnit === "PORTION" &&
        !servingId
      ) {
        throw new Error("Выбери размер порции.");
      }

      const eatenAt = toIsoDateTime(date, eatenTime);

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
            quantity: quantityNumber,
            quantityUnit,
            eatenAt,
          },
        },
      );

      await loadDiary();

      setSuccess("Продукт добавлен в дневник.");
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  // ==================================================
  // Редактирование записи
  // ==================================================

  const [editingEntryId, setEditingEntryId] =
    useState("");

  const [editQuantity, setEditQuantity] =
    useState("");

  const [editMealType, setEditMealType] =
    useState<MealType>("BREAKFAST");

  const [editDate, setEditDate] =
    useState("");

  const [editTime, setEditTime] =
    useState("");

  const editingEntry = diary?.entries.find(
    (entry) => entry.id === editingEntryId,
  );

  function startEditing(entry: DiaryEntry) {
    try {
      const dateTime = getLocalDateTimeParts(entry.eatenAt);

      setEditingEntryId(entry.id);
      setEditQuantity(entry.quantityValue);
      setEditMealType(entry.mealType);
      setEditDate(dateTime.date);
      setEditTime(dateTime.time);

      setError("");
      setSuccess("");
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    }
  }

  function cancelEditing() {
    setEditingEntryId("");
  }

  async function saveEditedEntry(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!editingEntryId) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const quantityNumber = Number(editQuantity);

      if (
        !Number.isFinite(quantityNumber) ||
        quantityNumber <= 0
      ) {
        throw new Error("Укажи корректное количество.");
      }

      const eatenAt = toIsoDateTime(
        editDate,
        editTime,
      );

      await apiRequest(
        `/me/nutrition/diary-entries/${editingEntryId}`,
        {
          method: "PATCH",
          accessToken,
          body: {
            quantity: quantityNumber,
            mealType: editMealType,
            eatenAt,
          },
        },
      );

      setEditingEntryId("");

      await loadDiary();

      setSuccess("Запись дневника обновлена.");
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  // ==================================================
  // Удаление записи
  // ==================================================

  async function removeEntry(id: string) {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/nutrition/diary-entries/${id}`,
        {
          method: "DELETE",
          accessToken,
        },
      );

      if (editingEntryId === id) {
        setEditingEntryId("");
      }

      await loadDiary();

      setSuccess("Запись удалена.");
    } catch (requestError) {
      setError(getNutritionErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  // ==================================================
  // Отображение
  // ==================================================

  return (
    <section className="wellness-section">
      <header className="wellness-heading">
        <div>
          <span>ПИТАНИЕ</span>
          <h2>Дневник питания</h2>
          <p>
            Отслеживай калории, БЖУ и соблюдение дневной цели.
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

      {/* ============================================ */}
      {/* Цель питания */}
      {/* ============================================ */}

      <div className="wellness-card">
        <h3>Цель питания</h3>

        {targetLoading ? (
          <p>Загрузка цели...</p>
        ) : target ? (
          <>
            <div className="wellness-stats-grid">
              <div>
                <span>Калории в день</span>

                <strong>
                  {formatNumber(target.targetCalories)} ккал
                </strong>

                <small>
                  {target.calculationMethod === "MANUAL"
                    ? "Ручная цель"
                    : "Автоматический расчёт"}
                </small>
              </div>

              <div>
                <span>Белки</span>

                <strong>
                  {formatNumber(target.targetProteinG, 1)} г
                </strong>
              </div>

              <div>
                <span>Жиры</span>

                <strong>
                  {formatNumber(target.targetFatG, 1)} г
                </strong>
              </div>

              <div>
                <span>Углеводы</span>

                <strong>
                  {formatNumber(target.targetCarbsG, 1)} г
                </strong>
              </div>
            </div>

            {target.bmrKcal !== null &&
              target.tdeeKcal !== null && (
                <p>
                  Основной обмен:{" "}
                  {formatNumber(target.bmrKcal)} ккал.
                  Расход с учётом активности:{" "}
                  {formatNumber(target.tdeeKcal)} ккал.
                </p>
              )}

            <p>
              Цель: {getGoalLabel(target.goalType)}.
            </p>
          </>
        ) : (
          <p>
            Цель питания ещё не настроена. Рассчитай её
            автоматически или задай вручную.
          </p>
        )}

        <h3>Настроить цель</h3>

        <label>
          <span>Основная цель</span>

          <select
            value={goalType}
            onChange={(event) => {
              setGoalType(event.target.value as GoalType);
              setPreview(null);
            }}
          >
            {GOALS.map((goal) => (
              <option
                key={goal.value}
                value={goal.value}
              >
                {goal.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Режим настройки БЖУ</span>

          <select
            value={macroTargetMode}
            onChange={(event) => {
              setMacroTargetMode(
                event.target.value as MacroTargetMode,
              );
            }}
          >
            <option value="PERCENTAGES">В процентах</option>
            <option value="GRAMS">В граммах</option>
          </select>
        </label>

        <div className="wellness-form-grid">
          <label>
            <span>
              Белки{" "}
              {macroTargetMode === "PERCENTAGES"
                ? "(%)"
                : "(г)"}
            </span>

            <input
              type="number"
              min="0"
              max={macroMaximum}
              step="0.1"
              value={proteinValue}
              onChange={(event) =>
                setProteinValue(event.target.value)
              }
            />
          </label>

          <label>
            <span>
              Жиры{" "}
              {macroTargetMode === "PERCENTAGES"
                ? "(%)"
                : "(г)"}
            </span>

            <input
              type="number"
              min="0"
              max={macroMaximum}
              step="0.1"
              value={fatValue}
              onChange={(event) =>
                setFatValue(event.target.value)
              }
            />
          </label>

          <label>
            <span>
              Углеводы{" "}
              {macroTargetMode === "PERCENTAGES"
                ? "(%)"
                : "(г)"}
            </span>

            <input
              type="number"
              min="0"
              max={macroMaximum}
              step="0.1"
              value={carbsValue}
              onChange={(event) =>
                setCarbsValue(event.target.value)
              }
            />
          </label>
        </div>

        {macroTargetMode === "PERCENTAGES" && (
          <p>
            Сумма распределения:{" "}
            {formatNumber(macroPercentTotal, 1)}%.
            {!macroPercentagesValid &&
              " Сумма должна составлять ровно 100%."}
          </p>
        )}

        <h3>Автоматический расчёт</h3>

        <p>
          Расчёт использует данные профиля, измерение веса,
          уровень активности и выбранную цель.
        </p>

        <button
          type="button"
          disabled={previewLoading || targetSaving}
          onClick={() => void previewTarget()}
        >
          {previewLoading
            ? "Рассчитываем..."
            : "Рассчитать калории"}
        </button>

        {preview && (
          <>
            <div className="wellness-stats-grid">
              <div>
                <span>Основной обмен</span>
                <strong>
                  {formatNumber(preview.bmrKcal)} ккал
                </strong>
              </div>

              <div>
                <span>Расход с активностью</span>
                <strong>
                  {formatNumber(preview.tdeeKcal)} ккал
                </strong>
              </div>

              <div>
                <span>Цель по формуле</span>
                <strong>
                  {formatNumber(preview.targetCalories)} ккал
                </strong>
              </div>

              <div>
                <span>Корректировка под цель</span>
                <strong>
                  {preview.goalAdjustmentPercent > 0
                    ? "+"
                    : ""}
                  {formatNumber(
                    preview.goalAdjustmentPercent,
                    1,
                  )}
                  %
                </strong>
              </div>
            </div>

            <button
              type="button"
              disabled={targetSaving || !canSaveMacros}
              onClick={() => void saveAutomaticTarget()}
            >
              {targetSaving
                ? "Сохраняем..."
                : "Сохранить автоматическую цель"}
            </button>
          </>
        )}

        <h3>Ручная настройка</h3>

        <label>
          <span>Калорийность в день</span>

          <input
            type="number"
            min="500"
            max="10000"
            step="1"
            value={manualCalories}
            onChange={(event) =>
              setManualCalories(event.target.value)
            }
            placeholder="Например, 2000"
          />
        </label>

        <button
          type="button"
          disabled={targetSaving || !canSaveMacros}
          onClick={() => void saveManualTarget()}
        >
          {targetSaving
            ? "Сохраняем..."
            : "Сохранить ручную цель"}
        </button>
      </div>

      {/* ============================================ */}
      {/* Итоги за день */}
      {/* ============================================ */}

      <div className="wellness-card">
        <h3>Показатели за день</h3>

        <label>
          <span>Дата дневника</span>

          <input
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setEditingEntryId("");
            }}
          />
        </label>

        {loading ? (
          <p>Загрузка дневника...</p>
        ) : (
          <>
            <div className="wellness-stats-grid">
              <div>
                <span>Калории</span>

                <strong>
                  {formatNumber(
                    diary?.totals.calories ?? 0,
                  )}{" "}
                  ккал
                </strong>

                <small>
                  {diary?.target
                    ? `Цель: ${formatNumber(
                        diary.target.targetCalories,
                      )} ккал`
                    : "Цель не задана"}
                </small>
              </div>

              <div>
                <span>Белки</span>

                <strong>
                  {formatNumber(
                    diary?.totals.protein ?? 0,
                    1,
                  )}{" "}
                  г
                </strong>

                <small>
                  {diary?.target?.targetProteinG !== null &&
                  diary?.target?.targetProteinG !== undefined
                    ? `Цель: ${formatNumber(
                        diary.target.targetProteinG,
                        1,
                      )} г`
                    : ""}
                </small>
              </div>

              <div>
                <span>Жиры</span>

                <strong>
                  {formatNumber(
                    diary?.totals.fat ?? 0,
                    1,
                  )}{" "}
                  г
                </strong>

                <small>
                  {diary?.target?.targetFatG !== null &&
                  diary?.target?.targetFatG !== undefined
                    ? `Цель: ${formatNumber(
                        diary.target.targetFatG,
                        1,
                      )} г`
                    : ""}
                </small>
              </div>

              <div>
                <span>Углеводы</span>

                <strong>
                  {formatNumber(
                    diary?.totals.carbs ?? 0,
                    1,
                  )}{" "}
                  г
                </strong>

                <small>
                  {diary?.target?.targetCarbsG !== null &&
                  diary?.target?.targetCarbsG !== undefined
                    ? `Цель: ${formatNumber(
                        diary.target.targetCarbsG,
                        1,
                      )} г`
                    : ""}
                </small>
              </div>
            </div>

            {diary?.remainingCalories !== null &&
              diary?.remainingCalories !== undefined && (
                <p>
                  {diary.remainingCalories >= 0
                    ? `Осталось: ${formatNumber(
                        diary.remainingCalories,
                      )} ккал`
                    : `Превышение цели: ${formatNumber(
                        Math.abs(diary.remainingCalories),
                      )} ккал`}
                </p>
              )}
          </>
        )}
      </div>

      {/* ============================================ */}
      {/* Добавление продукта */}
      {/* ============================================ */}

      <div className="wellness-card">
        <h3>Добавить продукт</h3>

        <form onSubmit={addEntry}>
          <label>
            <span>Поиск продукта</span>

            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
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
              disabled={productsLoading}
              onChange={(event) => {
                const value = event.target.value;

                setSelectedProduct(value);

                const item = products.find(
                  (product) => product.id === value,
                );

                if (item) {
                  setQuantityUnit(item.nutritionBasis);

                  setServingId(
                    item.servings.find(
                      (serving) => serving.isDefault,
                    )?.id ?? "",
                  );
                }
              }}
              required
            >
              <option value="">
                {productsLoading
                  ? "Загрузка продуктов..."
                  : "Выбери продукт"}
              </option>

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
              {productsTotal} продуктов · Страница{" "}
              {productsPage} из {productsTotalPages}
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
                setMealType(event.target.value as MealType)
              }
            >
              {MEALS.map((meal) => (
                <option
                  key={meal.value}
                  value={meal.value}
                >
                  {meal.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Дата приёма пищи</span>

            <input
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setEditingEntryId("");
              }}
              required
            />
          </label>

          <label>
            <span>Время приёма пищи</span>

            <input
              type="time"
              value={eatenTime}
              onChange={(event) =>
                setEatenTime(event.target.value)
              }
              required
            />
          </label>

          {selected && (
            <>
              <label>
                <span>Единица количества</span>

                <select
                  value={quantityUnit}
                  onChange={(event) =>
                    setQuantityUnit(
                      event.target.value as QuantityUnit,
                    )
                  }
                >
                  {selected.nutritionBasis === "GRAM" ? (
                    <option value="GRAM">Граммы</option>
                  ) : (
                    <option value="MILLILITER">
                      Миллилитры
                    </option>
                  )}

                  {selected.servings.length > 0 && (
                    <option value="PORTION">
                      Порции
                    </option>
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
                    <option value="">
                      Выбери порцию
                    </option>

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
              max="100000"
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
            {saving
              ? "Сохраняем..."
              : "Добавить в дневник"}
          </button>
        </form>
      </div>

      {/* ============================================ */}
      {/* Редактирование записи */}
      {/* ============================================ */}

      {editingEntry && (
        <div className="wellness-card">
          <h3>Редактирование записи</h3>

          <p>{editingEntry.productNameSnapshot}</p>

          <form onSubmit={saveEditedEntry}>
            <div className="wellness-form-grid">
              <label>
                <span>Количество</span>

                <input
                  type="number"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  value={editQuantity}
                  onChange={(event) =>
                    setEditQuantity(event.target.value)
                  }
                  required
                />
              </label>

              <label>
                <span>Приём пищи</span>

                <select
                  value={editMealType}
                  onChange={(event) =>
                    setEditMealType(
                      event.target.value as MealType,
                    )
                  }
                >
                  {MEALS.map((meal) => (
                    <option
                      key={meal.value}
                      value={meal.value}
                    >
                      {meal.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Дата</span>

                <input
                  type="date"
                  value={editDate}
                  onChange={(event) =>
                    setEditDate(event.target.value)
                  }
                  required
                />
              </label>

              <label>
                <span>Время</span>

                <input
                  type="time"
                  value={editTime}
                  onChange={(event) =>
                    setEditTime(event.target.value)
                  }
                  required
                />
              </label>
            </div>

            <p>
              Единица измерения:{" "}
              {getQuantityLabel(editingEntry)}.
            </p>

            <button
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Сохраняем..."
                : "Сохранить изменения"}
            </button>

            <button
              type="button"
              className="wellness-secondary"
              onClick={cancelEditing}
              disabled={saving}
            >
              Отмена
            </button>
          </form>
        </div>
      )}

      {/* ============================================ */}
      {/* Записи дневника */}
      {/* ============================================ */}

      <div className="wellness-card">
        <h3>Записи за день</h3>

        {loading ? (
          <p>Загрузка...</p>
        ) : diary?.entries.length ? (
          <div className="wellness-list">
            {diary.entries.map((entry) => (
              <article key={entry.id}>
                <div>
                  <strong>
                    {entry.productNameSnapshot}
                  </strong>

                  <small>
                    {getMealLabel(entry.mealType)} ·{" "}
                    {entry.quantityValue}{" "}
                    {getQuantityLabel(entry)} ·{" "}
                    {new Date(
                      entry.eatenAt,
                    ).toLocaleTimeString("ru-RU", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </small>

                  <small>
                    Б: {formatNumber(entry.proteinG, 1)} г ·{" "}
                    Ж: {formatNumber(entry.fatG, 1)} г ·{" "}
                    У: {formatNumber(entry.carbsG, 1)} г
                  </small>
                </div>

                <div>
                  <strong>
                    {formatNumber(entry.caloriesKcal)} ккал
                  </strong>

                  <button
                    type="button"
                    className="wellness-secondary"
                    onClick={() => startEditing(entry)}
                    disabled={saving}
                  >
                    Изменить
                  </button>

                  <button
                    type="button"
                    onClick={() => void removeEntry(entry.id)}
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
    </section>
  );
}