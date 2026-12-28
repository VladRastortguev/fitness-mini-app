import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { apiRequest } from "../../lib/api";

interface CycleSettings {
  averageCycleLengthDays: number | null;
  averagePeriodLengthDays: number | null;
  predictionsEnabled: boolean;
  trackingEnabled: boolean;
}

interface CyclePeriod {
  id: string;
  startDate: string;
  endDate: string | null;
}

interface CycleCalendar {
  recorded: Array<{
    id: string;
    startDate: string;
    endDate: string | null;
    kind: "RECORDED";
  }>;
  predicted: Array<{
    startDate: string;
    endDate: string;
    kind: "PREDICTED";
    reliability: "APPROXIMATE";
  }>;
  predictionNotice: string;
}

interface Props {
  accessToken: string;
}

export default function CycleDashboard({
  accessToken,
}: Props) {
  const [consentGranted, setConsentGranted] =
    useState(false);

  const [settings, setSettings] =
    useState<CycleSettings>({
      averageCycleLengthDays: 28,
      averagePeriodLengthDays: 5,
      predictionsEnabled: true,
      trackingEnabled: true,
    });

  const [periods, setPeriods] =
    useState<CyclePeriod[]>([]);

  const [calendar, setCalendar] =
    useState<CycleCalendar | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await apiRequest<{
      consentGranted: boolean;
      settings: CycleSettings | null;
    }>(
      "/me/cycle/settings",
      { accessToken },
    );

    setConsentGranted(response.consentGranted);

    if (!response.consentGranted) {
      setPeriods([]);
      setCalendar(null);
      return;
    }

    if (response.settings) {
      setSettings(response.settings);
    }

    const [history, calendarData] =
      await Promise.all([
        apiRequest<CyclePeriod[]>(
          "/me/cycle/periods",
          { accessToken },
        ),

        apiRequest<CycleCalendar>(
          `/me/cycle/calendar?from=${new Date().toISOString().slice(0, 10)}&to=${new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10)}`,
          { accessToken },
        ),
      ]);

    setPeriods(history);
    setCalendar(calendarData);
  }, [accessToken]);

  useEffect(() => {
    void load().catch((requestError: unknown) => {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить календарь.",
      );
    });
  }, [load]);

  async function grantConsent() {
    setBusy(true);
    setError("");

    try {
      await apiRequest(
        "/me/cycle/consent",
        {
          method: "POST",
          accessToken,
        },
      );

      setConsentGranted(true);
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось сохранить согласие.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeConsent() {
    if (
      !window.confirm(
        "Отозвать согласие и отключить доступ к данным цикла?",
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      await apiRequest(
        "/me/cycle/consent",
        {
          method: "DELETE",
          accessToken,
        },
      );

      setConsentGranted(false);
      setPeriods([]);
      setCalendar(null);
      setMessage("Согласие отозвано.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось отозвать согласие.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const updated =
        await apiRequest<CycleSettings>(
          "/me/cycle/settings",
          {
            method: "PUT",
            accessToken,
            body: {
              ...settings,
              averageCycleLengthDays:
                settings.averageCycleLengthDays === null
                  ? null
                  : Number(settings.averageCycleLengthDays),
              averagePeriodLengthDays:
                settings.averagePeriodLengthDays === null
                  ? null
                  : Number(settings.averagePeriodLengthDays),
            },
          },
        );

      setSettings(updated);
      setMessage("Настройки сохранены.");

      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось сохранить настройки.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addPeriod(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await apiRequest(
        "/me/cycle/periods",
        {
          method: "POST",
          accessToken,
          body: {
            startDate,
            endDate: endDate || null,
          },
        },
      );

      setStartDate("");
      setEndDate("");

      setMessage("Запись добавлена.");

      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось добавить период.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!consentGranted) {
    return (
      <section className="wellness-section">
        <div className="wellness-card">
          <h2>Менструальный календарь</h2>

          <p>
            Для использования календаря необходимо дать
            согласие на обработку данных о цикле.
            Эти сведения доступны только тебе.
          </p>

          <button
            type="button"
            onClick={() => void grantConsent()}
            disabled={busy}
          >
            Согласиться и включить календарь
          </button>
        </div>

        {error && <div className="wellness-alert error">{error}</div>}
      </section>
    );
  }

  return (
    <section className="wellness-section">
      <header className="wellness-heading">
        <div>
          <span>ЗДОРОВЬЕ</span>
          <h2>Менструальный календарь</h2>
        </div>

        <button
          type="button"
          className="wellness-secondary"
          onClick={() => void revokeConsent()}
          disabled={busy}
        >
          Отозвать согласие
        </button>
      </header>

      {error && <div className="wellness-alert error">{error}</div>}
      {message && <div className="wellness-alert success">{message}</div>}

      <div className="wellness-card">
        <h3>Настройки цикла</h3>

        <form onSubmit={saveSettings}>
          <label>
            <span>Средняя длина цикла, дней</span>
            <input
              type="number"
              min="21"
              max="45"
              value={settings.averageCycleLengthDays ?? ""}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  averageCycleLengthDays:
                    event.target.value
                      ? Number(event.target.value)
                      : null,
                }))
              }
            />
          </label>

          <label>
            <span>Средняя длительность менструации, дней</span>
            <input
              type="number"
              min="1"
              max="10"
              value={settings.averagePeriodLengthDays ?? ""}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  averagePeriodLengthDays:
                    event.target.value
                      ? Number(event.target.value)
                      : null,
                }))
              }
            />
          </label>

          <label className="wellness-checkbox">
            <input
              type="checkbox"
              checked={settings.trackingEnabled}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  trackingEnabled: event.target.checked,
                }))
              }
            />
            Отслеживание включено
          </label>

          <label className="wellness-checkbox">
            <input
              type="checkbox"
              checked={settings.predictionsEnabled}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  predictionsEnabled: event.target.checked,
                }))
              }
            />
            Показывать приблизительный прогноз
          </label>

          <button type="submit" disabled={busy}>
            Сохранить настройки
          </button>
        </form>
      </div>

      <div className="wellness-card">
        <h3>Добавить менструацию</h3>

        <form onSubmit={addPeriod}>
          <label>
            <span>Начало</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(event) =>
                setStartDate(event.target.value)
              }
            />
          </label>

          <label>
            <span>Окончание, если известно</span>
            <input
              type="date"
              value={endDate}
              onChange={(event) =>
                setEndDate(event.target.value)
              }
            />
          </label>

          <button type="submit" disabled={busy}>
            Сохранить запись
          </button>
        </form>
      </div>

      <div className="wellness-card">
        <h3>История</h3>

        <div className="wellness-list">
          {periods.map((period) => (
            <article key={period.id}>
              <div>
                <strong>{period.startDate}</strong>
                <small>
                  {period.endDate
                    ? `Окончание: ${period.endDate}`
                    : "Окончание не указано"}
                </small>
              </div>
            </article>
          ))}

          {!periods.length && (
            <p>История пока пуста.</p>
          )}
        </div>
      </div>

      <div className="wellness-card">
        <h3>Предстоящие даты</h3>

        {calendar?.predicted.length ? (
          calendar.predicted.map((item) => (
            <article
              key={item.startDate}
              className="wellness-list-row"
            >
              <strong>
                {item.startDate} — {item.endDate}
              </strong>
              <span>Прогноз</span>
            </article>
          ))
        ) : (
          <p>Пока недостаточно данных для прогноза.</p>
        )}

        <small>{calendar?.predictionNotice}</small>
      </div>
    </section>
  );
}