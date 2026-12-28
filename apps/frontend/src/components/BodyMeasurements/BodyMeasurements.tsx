import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import type {
  FormEvent,
} from "react";

import { apiRequest } from "../../lib/api";

import "./BodyMeasurements.css";

type MeasurementType =
  | "WEIGHT"
  | "BODY_FAT_PERCENT"
  | "WAIST"
  | "CHEST"
  | "HIPS"
  | "THIGH"
  | "ARM";

type MeasurementFilter =
  | "ALL"
  | MeasurementType;

type PeriodFilter =
  | "30"
  | "90"
  | "365"
  | "ALL";

interface BodyMeasurement {
  id: string;
  measurementType: MeasurementType;
  value: string;
  unit: "KG" | "CM" | "PERCENT";
  measuredAt: string;
  notes: string | null;
  createdAt: string;
}

interface MeasurementsResponse {
  items: BodyMeasurement[];
  total: number;
}

interface MeasurementForm {
  measurementType: MeasurementType;
  value: string;
  measuredAt: string;
  notes: string;
}

interface Props {
  accessToken: string;
}

const TYPE_LABELS: Record<MeasurementType, string> = {
  WEIGHT: "Вес",
  BODY_FAT_PERCENT: "Процент жира",
  WAIST: "Талия",
  CHEST: "Грудь",
  HIPS: "Бёдра",
  THIGH: "Бедро",
  ARM: "Рука",
};

const UNIT_LABELS: Record<MeasurementType, string> = {
  WEIGHT: "кг",
  BODY_FAT_PERCENT: "%",
  WAIST: "см",
  CHEST: "см",
  HIPS: "см",
  THIGH: "см",
  ARM: "см",
};

const EMPTY_FORM: MeasurementForm = {
  measurementType: "WEIGHT",
  value: "",
  measuredAt: getTodayDate(),
  notes: "",
};

function getTodayDate(): string {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1,
  ).padStart(2, "0");

  const day = String(
    now.getDate(),
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDateInputValue(
  value: string,
): string {
  return new Date(value)
    .toISOString()
    .slice(0, 10);
}

function formatDate(
  value: string,
): string {
  return new Intl.DateTimeFormat(
    "ru-RU",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(new Date(value));
}

function formatValue(
  value: number,
): string {
  return new Intl.NumberFormat(
    "ru-RU",
    {
      maximumFractionDigits: 2,
    },
  ).format(value);
}

function getPeriodStart(
  period: PeriodFilter,
): number | null {
  if (period === "ALL") {
    return null;
  }

  const date = new Date();

  date.setUTCHours(0, 0, 0, 0);

  date.setUTCDate(
    date.getUTCDate() - Number(period),
  );

  return date.getTime();
}

function getChangeLabel(
  current: number,
  previous: number,
): string {
  const difference = current - previous;

  if (difference > 0) {
    return `+${formatValue(difference)}`;
  }

  if (difference < 0) {
    return formatValue(difference);
  }

  return "0";
}

export default function BodyMeasurements({
  accessToken,
}: Props) {
  const [measurements, setMeasurements] =
    useState<BodyMeasurement[]>([]);

  const [form, setForm] =
    useState<MeasurementForm>({
      ...EMPTY_FORM,
      measuredAt: getTodayDate(),
    });

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [historyFilter, setHistoryFilter] =
    useState<MeasurementFilter>("ALL");

  const [chartType, setChartType] =
    useState<MeasurementType>("WEIGHT");

  const [chartPeriod, setChartPeriod] =
    useState<PeriodFilter>("90");

  const [historyPeriod, setHistoryPeriod] =
    useState<PeriodFilter>("90");

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [successMessage, setSuccessMessage] =
    useState<string | null>(null);

  const loadMeasurements = useCallback(
    async () => {
      const response =
        await apiRequest<MeasurementsResponse>(
          "/me/measurements",
          {
            accessToken,
          },
        );

      setMeasurements(response.items);
    },
    [accessToken],
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        const response =
          await apiRequest<MeasurementsResponse>(
            "/me/measurements",
            {
              accessToken,
            },
          );

        if (!cancelled) {
          setMeasurements(response.items);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Не удалось загрузить измерения.",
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
  }, [accessToken]);

  const filteredHistory = useMemo(() => {
    const periodStart = getPeriodStart(historyPeriod);

    return measurements
      .filter((item) => {
        if (
          historyFilter !== "ALL" &&
          item.measurementType !== historyFilter
        ) {
          return false;
        }

        if (periodStart !== null) {
          const measuredAt = new Date(
            item.measuredAt,
          ).getTime();

          if (measuredAt < periodStart) {
            return false;
          }
        }

        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.measuredAt).getTime() -
          new Date(a.measuredAt).getTime(),
      );
  }, [
    measurements,
    historyFilter,
    historyPeriod,
  ]);

  const chartMeasurements = useMemo(() => {
    const periodStart = getPeriodStart(chartPeriod);

    return measurements
      .filter((item) => {
        if (
          item.measurementType !== chartType
        ) {
          return false;
        }

        if (periodStart !== null) {
          return (
            new Date(item.measuredAt).getTime() >=
            periodStart
          );
        }

        return true;
      })
      .sort(
        (a, b) =>
          new Date(a.measuredAt).getTime() -
          new Date(b.measuredAt).getTime(),
      );
  }, [
    measurements,
    chartType,
    chartPeriod,
  ]);

  const latestMeasurement =
    chartMeasurements.length > 0
      ? chartMeasurements[
          chartMeasurements.length - 1
        ]
      : null;

  const previousMeasurement =
    chartMeasurements.length > 1
      ? chartMeasurements[
          chartMeasurements.length - 2
        ]
      : null;

  const chartPoints = useMemo(() => {
    if (chartMeasurements.length === 0) {
      return [];
    }

    const values = chartMeasurements.map(
      (item) => Number(item.value),
    );

    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);

    const range =
      maxValue - minValue || 1;

    return chartMeasurements.map(
      (item, index) => {
        const x =
          chartMeasurements.length === 1
            ? 320
            : 38 +
              (index /
                (chartMeasurements.length - 1)) *
                564;

        const y =
          178 -
          ((Number(item.value) - minValue) /
            range) *
            135;

        return {
          x,
          y,
          item,
        };
      },
    );
  }, [chartMeasurements]);

  const polylinePoints = chartPoints
    .map(
      (point) =>
        `${point.x},${point.y}`,
    )
    .join(" ");

  function resetForm() {
    setForm({
      ...EMPTY_FORM,
      measuredAt: getTodayDate(),
    });

    setEditingId(null);
  }

  function beginEdit(
    measurement: BodyMeasurement,
  ) {
    setEditingId(measurement.id);

    setForm({
      measurementType:
        measurement.measurementType,
      value: measurement.value,
      measuredAt: getDateInputValue(
        measurement.measuredAt,
      ),
      notes: measurement.notes ?? "",
    });

    setError(null);
    setSuccessMessage(null);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError(null);
    setSuccessMessage(null);

    const value = Number(form.value);

    if (
      !Number.isFinite(value) ||
      value <= 0
    ) {
      setError(
        "Введите корректное положительное значение.",
      );

      return;
    }

    try {
      setSaving(true);

      const isEditing = editingId !== null;

      const path = isEditing
        ? `/me/measurements/${editingId}`
        : "/me/measurements";

      await apiRequest<BodyMeasurement>(
        path,
        {
          method: isEditing
            ? "PATCH"
            : "POST",

          accessToken,

          body: {
            measurementType:
              form.measurementType,

            value,

            measuredAt:
              form.measuredAt,

            notes:
              form.notes.trim() || null,
          },
        },
      );

      await loadMeasurements();

      resetForm();

      setSuccessMessage(
        isEditing
          ? "Измерение обновлено."
          : "Измерение добавлено.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось сохранить измерение.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(
    measurementId: string,
  ) {
    const confirmed = window.confirm(
      "Удалить эту запись измерения?",
    );

    if (!confirmed) {
      return;
    }

    setError(null);
    setSuccessMessage(null);

    try {
      setSaving(true);

      await apiRequest(
        `/me/measurements/${measurementId}`,
        {
          method: "DELETE",
          accessToken,
        },
      );

      await loadMeasurements();

      if (editingId === measurementId) {
        resetForm();
      }

      setSuccessMessage(
        "Измерение удалено.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось удалить измерение.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="body-measurements">
      <div className="body-measurements__heading">
        <div>
          <span className="body-measurements__eyebrow">
            ЛИЧНАЯ СТАТИСТИКА
          </span>

          <h2>Прогресс тела</h2>

          <p>
            Записывай изменения и следи за динамикой
            своих показателей.
          </p>
        </div>

        <div className="body-measurements__total">
          <strong>{measurements.length}</strong>
          <span>замеров</span>
        </div>
      </div>

      {error && (
        <div className="body-measurements__alert body-measurements__alert--error">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="body-measurements__alert body-measurements__alert--success">
          {successMessage}
        </div>
      )}

      <div className="body-measurements__layout">
        <section className="body-measurements__card">
          <div className="body-measurements__card-heading">
            <div>
              <span>01</span>
              <h3>
                {editingId
                  ? "Редактирование замера"
                  : "Добавить замер"}
              </h3>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="body-measurements__form"
          >
            <label>
              <span>Показатель</span>

              <select
                value={form.measurementType}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    measurementType:
                      event.target.value as MeasurementType,
                  }))
                }
              >
                {Object.entries(TYPE_LABELS).map(
                  ([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              <span>
                Значение (
                {UNIT_LABELS[form.measurementType]}
                )
              </span>

              <input
                type="number"
                min="0.01"
                max="500"
                step="0.01"
                required
                value={form.value}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    value: event.target.value,
                  }))
                }
                placeholder="Например, 75.5"
              />
            </label>

            <label>
              <span>Дата измерения</span>

              <input
                type="date"
                required
                max={getTodayDate()}
                value={form.measuredAt}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    measuredAt: event.target.value,
                  }))
                }
              />
            </label>

            <label>
              <span>Заметка</span>

              <textarea
                rows={3}
                maxLength={500}
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Например, утреннее измерение натощак"
              />
            </label>

            <div className="body-measurements__form-actions">
              <button
                type="submit"
                disabled={saving}
              >
                {saving
                  ? "Сохранение..."
                  : editingId
                    ? "Сохранить изменения"
                    : "Добавить замер"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="body-measurements__secondary-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Отмена
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="body-measurements__card">
          <div className="body-measurements__card-heading">
            <div>
              <span>02</span>
              <h3>Динамика показателя</h3>
            </div>
          </div>

          <div className="body-measurements__chart-controls">
            <label>
              <span>Показатель</span>

              <select
                value={chartType}
                onChange={(event) =>
                  setChartType(
                    event.target.value as MeasurementType,
                  )
                }
              >
                {Object.entries(TYPE_LABELS).map(
                  ([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              <span>Период</span>

              <select
                value={chartPeriod}
                onChange={(event) =>
                  setChartPeriod(
                    event.target.value as PeriodFilter,
                  )
                }
              >
                <option value="30">30 дней</option>
                <option value="90">90 дней</option>
                <option value="365">Год</option>
                <option value="ALL">Всё время</option>
              </select>
            </label>
          </div>

          {latestMeasurement && (
            <div className="body-measurements__stats">
              <div>
                <span>Последнее значение</span>

                <strong>
                  {formatValue(
                    Number(latestMeasurement.value),
                  )}{" "}
                  {UNIT_LABELS[chartType]}
                </strong>

                <small>
                  {formatDate(
                    latestMeasurement.measuredAt,
                  )}
                </small>
              </div>

              <div>
                <span>Изменение</span>

                <strong>
                  {previousMeasurement
                    ? getChangeLabel(
                        Number(latestMeasurement.value),
                        Number(previousMeasurement.value),
                      )
                    : "—"}{" "}
                  {previousMeasurement
                    ? UNIT_LABELS[chartType]
                    : ""}
                </strong>

                <small>
                  {previousMeasurement
                    ? "Относительно прошлого замера"
                    : "Пока нет предыдущего замера"}
                </small>
              </div>
            </div>
          )}

          {chartMeasurements.length >= 2 ? (
            <div className="body-measurements__chart">
              <svg
                viewBox="0 0 640 220"
                role="img"
                aria-label={`График показателя: ${TYPE_LABELS[chartType]}`}
              >
                <line
                  x1="30"
                  y1="43"
                  x2="610"
                  y2="43"
                  className="body-measurements__grid-line"
                />

                <line
                  x1="30"
                  y1="110"
                  x2="610"
                  y2="110"
                  className="body-measurements__grid-line"
                />

                <line
                  x1="30"
                  y1="178"
                  x2="610"
                  y2="178"
                  className="body-measurements__grid-line"
                />

                <polyline
                  points={polylinePoints}
                  className="body-measurements__chart-line"
                />

                {chartPoints.map((point) => (
                  <circle
                    key={point.item.id}
                    cx={point.x}
                    cy={point.y}
                    r="5"
                    className="body-measurements__chart-point"
                  />
                ))}
              </svg>

              <div className="body-measurements__chart-dates">
                <span>
                  {formatDate(
                    chartMeasurements[0].measuredAt,
                  )}
                </span>

                <span>
                  {formatDate(
                    chartMeasurements[
                      chartMeasurements.length - 1
                    ].measuredAt,
                  )}
                </span>
              </div>
            </div>
          ) : (
            <div className="body-measurements__empty-chart">
              <strong>Недостаточно данных</strong>

              <span>
                Добавь минимум два замера показателя,
                чтобы увидеть динамику.
              </span>
            </div>
          )}
        </section>
      </div>

      <section className="body-measurements__card body-measurements__history">
        <div className="body-measurements__card-heading">
          <div>
            <span>03</span>
            <h3>История измерений</h3>
          </div>
        </div>

        <div className="body-measurements__history-controls">
          <label>
            <span>Показатель</span>

            <select
              value={historyFilter}
              onChange={(event) =>
                setHistoryFilter(
                  event.target.value as MeasurementFilter,
                )
              }
            >
              <option value="ALL">
                Все показатели
              </option>

              {Object.entries(TYPE_LABELS).map(
                ([value, label]) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>

          <label>
            <span>Период</span>

            <select
              value={historyPeriod}
              onChange={(event) =>
                setHistoryPeriod(
                  event.target.value as PeriodFilter,
                )
              }
            >
              <option value="30">30 дней</option>
              <option value="90">90 дней</option>
              <option value="365">Год</option>
              <option value="ALL">Всё время</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="body-measurements__empty">
            Загружаем историю...
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="body-measurements__empty">
            <strong>Пока нет измерений</strong>

            <span>
              Добавь первый замер, чтобы начать
              отслеживать прогресс.
            </span>
          </div>
        ) : (
          <div className="body-measurements__history-list">
            {filteredHistory.map((item) => (
              <article
                key={item.id}
                className="body-measurements__history-item"
              >
                <div className="body-measurements__history-main">
                  <strong>
                    {TYPE_LABELS[item.measurementType]}
                  </strong>

                  <span>
                    {formatDate(item.measuredAt)}
                  </span>

                  {item.notes && (
                    <small>{item.notes}</small>
                  )}
                </div>

                <div className="body-measurements__history-value">
                  <strong>
                    {formatValue(
                      Number(item.value),
                    )}
                  </strong>

                  <span>
                    {UNIT_LABELS[item.measurementType]}
                  </span>
                </div>

                <div className="body-measurements__history-actions">
                  <button
                    type="button"
                    onClick={() => beginEdit(item)}
                    disabled={saving}
                  >
                    Изменить
                  </button>

                  <button
                    type="button"
                    className="body-measurements__delete-button"
                    onClick={() =>
                      void handleDelete(item.id)
                    }
                    disabled={saving}
                  >
                    Удалить
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}