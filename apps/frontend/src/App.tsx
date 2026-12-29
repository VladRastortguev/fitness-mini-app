import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import { apiRequest } from "./lib/api";

import ExerciseLibrary from "./components/ExerciseLibrary/ExerciseLibrary";
import ProgramCatalog from "./components/ProgramCatalog/ProgramCatalog";
import TrainingDashboard from "./components/TrainingDashboard/TrainingDashboard";

import NutritionDashboard from "./components/Wellness/NutritionDashboard";
import CycleDashboard from "./components/Wellness/CycleDashboard";
import AnalyticsDashboard from "./components/Wellness/AnalyticsDashboard";
import NotificationSettings from "./components/Wellness/NotificationSettings";
import MyFoodProductsDashboard from "./components/Wellness/MyFoodProductsDashboard";

import "./App.css";

type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";

interface AuthUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
  role: UserRole;
  status: string;
}

interface AuthResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresAt: string;
  user: AuthUser;
}

interface UserProfile {
  birthDate: string | null;
  calculationSex: "FEMALE" | "MALE" | null;
  heightCm: string | null;
  trainingExperience:
    | "BEGINNER"
    | "INTERMEDIATE"
    | "ADVANCED"
    | null;
  activityLevel:
    | "SEDENTARY"
    | "LIGHTLY_ACTIVE"
    | "MODERATELY_ACTIVE"
    | "VERY_ACTIVE"
    | "EXTRA_ACTIVE"
    | null;
}

interface UserSettings {
  timezone: string;
  language: string;
  weightUnit: "KG" | "LB";
  heightUnit: "CM" | "INCH";
}

interface UserGoal {
  goalType: string;
  targetValue: string | null;
  targetUnit: string | null;
  startedOn: string;
  targetDate: string | null;
} 

interface ProfileResponse {
  profile: UserProfile;
  settings: UserSettings;
  activeGoal: UserGoal | null;
}

type AppState =
  | "loading"
  | "telegram_required"
  | "ready"
  | "error";

const EMPTY_PROFILE: UserProfile = {
  birthDate: null,
  calculationSex: null,
  heightCm: null,
  trainingExperience: null,
  activityLevel: null,
};

const EMPTY_SETTINGS: UserSettings = {
  timezone: "UTC",
  language: "ru",
  weightUnit: "KG",
  heightUnit: "CM",
};

export default function App() {
  const initialized = useRef(false);

  const [state, setState] = useState<AppState>("loading");

  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [user, setUser] = useState<AuthUser | null>(null);

  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);

  const [settings, setSettings] =
    useState<UserSettings>(EMPTY_SETTINGS);

  const [goalType, setGoalType] = useState("GENERAL_FITNESS");

  const [message, setMessage] = useState("");

  const [error, setError] = useState("");

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialized.current) {
      return;
    }

    initialized.current = true;

    const telegram = window.Telegram?.WebApp;

    telegram?.ready();
    telegram?.expand();

    // Используем только исходную строку initData.
    const initData = telegram?.initData ?? "";

    if (!initData) {
      setState("telegram_required");
      return;
    }

    const initialize = async () => {
      const auth = await apiRequest<AuthResponse>(
        "/auth/telegram",
        {
          method: "POST",
          body: {
            initData,
            timezone:
              Intl.DateTimeFormat().resolvedOptions().timeZone ||
              "UTC",
          },
        },
      );

      setAccessToken(auth.accessToken);
      setUser(auth.user);

      const [currentUser, currentProfile] = await Promise.all([
        apiRequest<AuthUser>("/auth/me", {
          accessToken: auth.accessToken,
        }),

        apiRequest<ProfileResponse>("/profile", {
          accessToken: auth.accessToken,
        }),
      ]);

      setUser(currentUser);
      setProfile(currentProfile.profile);
      setSettings(currentProfile.settings);

      if (currentProfile.activeGoal) {
        setGoalType(currentProfile.activeGoal.goalType);
      }

      setState("ready");
    };

    void initialize().catch((err: unknown) => {
      setError(
        err instanceof Error
          ? err.message
          : "Ошибка авторизации.",
      );

      setState("error");
    });
  }, []);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const updatedProfile = await apiRequest<UserProfile>(
        "/profile",
        {
          method: "PATCH",
          accessToken,
          body: {
            birthDate: profile.birthDate,
            calculationSex: profile.calculationSex,
            heightCm:
              profile.heightCm === null
                ? null
                : Number(profile.heightCm),
            trainingExperience: profile.trainingExperience,
            activityLevel: profile.activityLevel,
          },
        },
      );

      setProfile(updatedProfile);
      setMessage("Профиль сохранён.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить профиль.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (event: FormEvent) => {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const updatedSettings = await apiRequest<UserSettings>(
        "/profile/settings",
        {
          method: "PATCH",
          accessToken,
          body: settings,
        },
      );

      setSettings(updatedSettings);
      setMessage("Настройки сохранены.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить настройки.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGoal = async (event: FormEvent) => {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await apiRequest("/profile/goal", {
        method: "PUT",
        accessToken,
        body: {
          goalType,
        },
      });

      setMessage("Основная цель обновлена.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось изменить цель.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (!accessToken) {
      return;
    }

    setSaving(true);

    try {
      await apiRequest("/auth/logout", {
        method: "POST",
        accessToken,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось завершить сессию.",
      );
    } finally {
      setAccessToken(null);
      setUser(null);
      setState("telegram_required");
      setSaving(false);
    }
  };

  if (state === "loading") {
    return (
      <main className="app-shell">
        <div className="status-card">
          <div className="loader" />
          <h2>Подключаем приложение</h2>
          <p>Проверяем авторизацию и загружаем профиль.</p>
        </div>
      </main>
    );
  }

  if (state === "telegram_required") {
    return (
      <main className="app-shell">
        <div className="status-card">
          <div className="brand-icon">F</div>

          <h1>Fitness</h1>

          <p>
            Для входа открой приложение через Telegram.
          </p>
        </div>
      </main>
    );
  }

  if (state === "error") {
    return (
      <main className="app-shell">
        <div className="status-card">
          <div className="brand-icon">F</div>

          <h1>Не удалось войти</h1>

          <p>{error}</p>

          <button onClick={() => window.location.reload()}>
            Повторить попытку
          </button>
        </div>
      </main>
    );
  }

  if (!user || !accessToken) {
    return null;
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <div className="brand-label">FITNESS</div>

          <h1>
            Привет, {user.firstName || "пользователь"}!
          </h1>

          <p>
            Настроим твой профиль.
          </p>
        </div>

        <div className="role-label">
          {user.role}
        </div>
      </header>

      {message && (
        <div className="message success-message">
          {message}
        </div>
      )}

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      <section className="app-card">
        <div className="section-heading">
          <div>
            <span className="section-number">01</span>
            <h2>Основная информация</h2>
          </div>
        </div>

        <form onSubmit={handleSaveProfile}>
          <div className="form-grid">
            <label>
              <span>Дата рождения</span>
              <input
                type="date"
                value={profile.birthDate ?? ""}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    birthDate: event.target.value || null,
                  }))
                }
              />
            </label>

            <label>
              <span>Рост (см)</span>
              <input
                type="number"
                min="50"
                max="250"
                step="0.1"
                value={profile.heightCm ?? ""}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    heightCm: event.target.value || null,
                  }))
                }
                placeholder="Например, 175"
              />
            </label>

            <label>
              <span>Пол для расчёта калорий</span>
              <select
                value={profile.calculationSex ?? ""}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    calculationSex:
                      (event.target.value as
                        | "FEMALE"
                        | "MALE") || null,
                  }))
                }
              >
                <option value="">Не указан</option>
                <option value="FEMALE">Женский</option>
                <option value="MALE">Мужской</option>
              </select>
            </label>

            <label>
              <span>Опыт тренировок</span>
              <select
                value={profile.trainingExperience ?? ""}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    trainingExperience:
                      (event.target.value as
                        | "BEGINNER"
                        | "INTERMEDIATE"
                        | "ADVANCED") || null,
                  }))
                }
              >
                <option value="">Не указан</option>
                <option value="BEGINNER">Начальный</option>
                <option value="INTERMEDIATE">Средний</option>
                <option value="ADVANCED">Продвинутый</option>
              </select>
            </label>

            <label className="full-width">
              <span>Общая физическая активность</span>
              <select
                value={profile.activityLevel ?? ""}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    activityLevel:
                      (event.target.value as
                        | "SEDENTARY"
                        | "LIGHTLY_ACTIVE"
                        | "MODERATELY_ACTIVE"
                        | "VERY_ACTIVE"
                        | "EXTRA_ACTIVE") || null,
                  }))
                }
              >
                <option value="">Не указана</option>
                <option value="SEDENTARY">Минимальная</option>
                <option value="LIGHTLY_ACTIVE">Низкая</option>
                <option value="MODERATELY_ACTIVE">Средняя</option>
                <option value="VERY_ACTIVE">Высокая</option>
                <option value="EXTRA_ACTIVE">Очень высокая</option>
              </select>
            </label>
          </div>

          <button type="submit" disabled={saving}>
            Сохранить профиль
          </button>
        </form>
      </section>

      <section className="app-card">
        <div className="section-heading">
          <div>
            <span className="section-number">02</span>
            <h2>Моя основная цель</h2>
          </div>
        </div>

        <form onSubmit={handleSaveGoal}>
          <label>
            <span>Выбери главную цель</span>

            <select
              value={goalType}
              onChange={(event) => setGoalType(event.target.value)}
            >
              <option value="WEIGHT_LOSS">Снижение веса</option>
              <option value="MUSCLE_GAIN">Набор мышечной массы</option>
              <option value="MAINTAIN_WEIGHT">Поддержание веса</option>
              <option value="GENERAL_FITNESS">Общая физическая форма</option>
              <option value="STRENGTH">Развитие силы</option>
            </select>
          </label>

          <button type="submit" disabled={saving}>
            Сохранить цель
          </button>
        </form>
      </section>

      <section className="app-card">
        <div className="section-heading">
          <div>
            <span className="section-number">03</span>
            <h2>Настройки приложения</h2>
          </div>
        </div>

        <form onSubmit={handleSaveSettings}>
          <div className="form-grid">
            <label>
              <span>Часовой пояс</span>

              <input
                type="text"
                value={settings.timezone}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    timezone: event.target.value,
                  }))
                }
              />
            </label>

            <label>
              <span>Язык</span>

              <select
                value={settings.language}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    language: event.target.value,
                  }))
                }
              >
                <option value="ru">Русский</option>
                <option value="en">English</option>
              </select>
            </label>

            <label>
              <span>Единицы веса</span>

              <select
                value={settings.weightUnit}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    weightUnit: event.target.value as "KG" | "LB",
                  }))
                }
              >
                <option value="KG">Килограммы</option>
                <option value="LB">Фунты</option>
              </select>
            </label>

            <label>
              <span>Единицы роста</span>

              <select
                value={settings.heightUnit}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    heightUnit: event.target.value as "CM" | "INCH",
                  }))
                }
              >
                <option value="CM">Сантиметры</option>
                <option value="INCH">Дюймы</option>
              </select>
            </label>
          </div>

          <button type="submit" disabled={saving}>
            Сохранить настройки
          </button>
        </form>
      </section>

      <ExerciseLibrary accessToken={accessToken} />
      <ProgramCatalog accessToken={accessToken}  timezone={settings.timezone}/>
      <TrainingDashboard
        accessToken={accessToken}
        timezone={settings.timezone}
      />

      <NutritionDashboard
        accessToken={accessToken}
      />

      <MyFoodProductsDashboard
        accessToken={accessToken}
      />

      <CycleDashboard
        accessToken={accessToken}
      />

      <AnalyticsDashboard
        accessToken={accessToken}
      />

      <NotificationSettings
        accessToken={accessToken}
      />

      <section className="account-card">
        <div>
          <strong>
            {user.firstName} {user.lastName}
          </strong>

          <span>
            {user.username ? `@${user.username}` : "Telegram-пользователь"}
          </span>

          <small>{user.role}</small>
        </div>

        <button
          type="button"
          className="logout-button"
          onClick={handleLogout}
          disabled={saving}
        >
          Выйти
        </button>
      </section>
    </main>
  );
}