import {
  useEffect,
  useState,
} from "react";

import { apiRequest } from "../../lib/api";

interface Props {
  accessToken: string;
}

interface Preference {
  id: string | null;
  type: "WORKOUT_REMINDER" | "CYCLE_REMINDER";
  enabled: boolean;
  leadDays: number | null;
  localTime: string | null;
}

interface Delivery {
  id: string;
  type: string;
  scheduledAt: string;
  sentAt: string | null;
  status: string;
  failureCode: string | null;
}

export default function NotificationSettings({
  accessToken,
}: Props) {
  const [preferences, setPreferences] =
    useState<Preference[]>([]);

  const [history, setHistory] =
    useState<Delivery[]>([]);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [busy, setBusy] = useState(false);

  async function load() {
    const [prefs, deliveries] =
      await Promise.all([
        apiRequest<Preference[]>(
          "/me/notification-preferences",
          { accessToken },
        ),

        apiRequest<Delivery[]>(
          "/me/notifications",
          { accessToken },
        ),
      ]);

    setPreferences(prefs);
    setHistory(deliveries);
  }

  useEffect(() => {
    void load().catch((requestError: unknown) => {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить настройки.",
      );
    });
  }, [accessToken]);

  async function save(item: Preference) {
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        "/me/notification-preferences",
        {
          method: "PUT",
          accessToken,
          body: {
            type: item.type,
            enabled: item.enabled,
            localTime:
              item.localTime?.slice(0, 5) ?? "09:00",
            leadDays: item.leadDays ?? 0,
          },
        },
      );

      setSuccess("Настройки уведомлений сохранены.");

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

  function update(
    type: Preference["type"],
    patch: Partial<Preference>,
  ) {
    setPreferences((current) =>
      current.map((item) =>
        item.type === type
          ? { ...item, ...patch }
          : item,
      ),
    );
  }

  return (
    <section className="wellness-section">
      <header className="wellness-heading">
        <div>
          <span>TELEGRAM</span>
          <h2>Уведомления</h2>
          <p>
            Для доставки уведомлений нужно открыть бота
            и выполнить команду /start.
          </p>
        </div>
      </header>

      {error && <div className="wellness-alert error">{error}</div>}
      {success && <div className="wellness-alert success">{success}</div>}

      {preferences.map((item) => (
        <div className="wellness-card" key={item.type}>
          <h3>
            {item.type === "WORKOUT_REMINDER"
              ? "Напоминания о тренировках"
              : "Напоминания о цикле"}
          </h3>

          <label className="wellness-checkbox">
            <input
              type="checkbox"
              checked={item.enabled}
              onChange={(event) =>
                update(item.type, {
                  enabled: event.target.checked,
                })
              }
            />
            Включено
          </label>

          <label>
            <span>Время отправки</span>
            <input
              type="time"
              value={item.localTime?.slice(0, 5) ?? "09:00"}
              onChange={(event) =>
                update(item.type, {
                  localTime: event.target.value,
                })
              }
            />
          </label>

          <label>
            <span>За сколько дней напоминать</span>
            <input
              type="number"
              min="0"
              max="7"
              value={item.leadDays ?? 0}
              onChange={(event) =>
                update(item.type, {
                  leadDays: Number(event.target.value),
                })
              }
            />
          </label>

          <button
            type="button"
            disabled={busy}
            onClick={() => void save(item)}
          >
            Сохранить
          </button>
        </div>
      ))}

      <div className="wellness-card">
        <h3>История доставок</h3>

        <div className="wellness-list">
          {history.map((item) => (
            <article key={item.id}>
              <div>
                <strong>
                  {item.type === "WORKOUT_REMINDER"
                    ? "Тренировка"
                    : "Цикл"}
                </strong>

                <small>
                  {new Date(item.scheduledAt).toLocaleString("ru-RU")}
                </small>
              </div>

              <span>
                {item.status}
                {item.failureCode
                  ? ` · ${item.failureCode}`
                  : ""}
              </span>
            </article>
          ))}

          {!history.length && (
            <p>История уведомлений пока пуста.</p>
          )}
        </div>
      </div>
    </section>
  );
}