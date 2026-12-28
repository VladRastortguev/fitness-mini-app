import {
  useEffect,
  useState,
} from "react";

import { apiRequest } from "../../lib/api";

interface Props {
  accessToken: string;
}

interface Overview {
  training: {
    totalSessions: number;
    totalSets: number;
    totalVolumeKg: number;
  };
  body: {
    totalMeasurements: number;
  };
  nutrition: {
    recordedDays: number;
    averages: {
      calories: number;
      protein: number;
      fat: number;
      carbs: number;
    } | null;
  };
}

export default function AnalyticsDashboard({
  accessToken,
}: Props) {
  const [data, setData] =
    useState<Overview | null>(null);

  const [from, setFrom] =
    useState(() => {
      const date = new Date();
      date.setDate(date.getDate() - 30);
      return date.toISOString().slice(0, 10);
    });

  const [to, setTo] =
    useState(() =>
      new Date().toISOString().slice(0, 10),
    );

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        from,
        to,
      });

      const result = await apiRequest<Overview>(
        `/me/analytics/overview?${params.toString()}`,
        { accessToken },
      );

      setData(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить аналитику.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [accessToken, from, to]);

  return (
    <section className="wellness-section">
      <header className="wellness-heading">
        <div>
          <span>СТАТИСТИКА</span>
          <h2>Мой прогресс</h2>
        </div>
      </header>

      <div className="wellness-card">
        <div className="wellness-form-grid">
          <label>
            <span>С</span>
            <input
              type="date"
              value={from}
              onChange={(event) =>
                setFrom(event.target.value)
              }
            />
          </label>

          <label>
            <span>По</span>
            <input
              type="date"
              value={to}
              onChange={(event) =>
                setTo(event.target.value)
              }
            />
          </label>
        </div>
      </div>

      {error && <div className="wellness-alert error">{error}</div>}

      {loading ? (
        <div className="wellness-card">Загрузка...</div>
      ) : data ? (
        <div className="wellness-stats-grid">
          <div className="wellness-card">
            <span>Завершённые тренировки</span>
            <strong>{data.training.totalSessions}</strong>
          </div>

          <div className="wellness-card">
            <span>Подходы</span>
            <strong>{data.training.totalSets}</strong>
          </div>

          <div className="wellness-card">
            <span>Объём нагрузки</span>
            <strong>{data.training.totalVolumeKg} кг</strong>
          </div>

          <div className="wellness-card">
            <span>Измерения тела</span>
            <strong>{data.body.totalMeasurements}</strong>
          </div>

          <div className="wellness-card">
            <span>Дни с записями питания</span>
            <strong>{data.nutrition.recordedDays}</strong>
          </div>

          {data.nutrition.averages && (
            <div className="wellness-card">
              <span>Средние калории за день</span>
              <strong>
                {data.nutrition.averages.calories} ккал
              </strong>
            </div>
          )}
        </div>
      ) : (
        <div className="wellness-card">
          За выбранный период данных пока нет.
        </div>
      )}
    </section>
  );
}