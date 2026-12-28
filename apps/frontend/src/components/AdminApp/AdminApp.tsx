import {
  useEffect,
  useState,
} from "react";

import type {
  FormEvent,
} from "react";

import {
  adminApi,
  startAdminLogin,
} from "../../lib/admin-api";

import "./AdminApp.css";
import ExercisesPage from "./pages/ExercisesPage";
import ProgramsPage from "./pages/ProgramsPage";
import FoodProductsPage from "./pages/FoodProductsPage";

type AdminRole = "ADMIN" | "SUPER_ADMIN";
type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";
type UserStatus = "ACTIVE" | "BLOCKED" | "DELETED";

interface AdminMe {
  id: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  role: AdminRole;
}

interface DashboardData {
  users: {
    total: number;
    active: number;
    blocked: number;
    administrators: number;
  };
  moderation: {
    exercises: number;
    programs: number;
    products: number;
    total: number;
  };
  adminTasks: {
    open: number;
  };
}

interface AdminUser {
  id: string;
  telegramUserId: string;
  telegramUsername: string | null;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

interface UserListResponse {
  items: AdminUser[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ModerationItem {
  id: string;
  name: string;
  createdAt: string;
  ownerUserId: string | null;
  [key: string]: unknown;
}

interface ModerationResponse {
  exercises: ModerationItem[];
  programs: ModerationItem[];
  products: ModerationItem[];
  total: number;
}

interface AdminTask {
  id: string;
  title: string;
  description: string;
  status:
    | "OPEN"
    | "IN_PROGRESS"
    | "RESOLVED"
    | "DISMISSED";
  createdAt: string;
  items: Array<{
    id: string;
    recommendedAction: string;
    status: string;
  }>;
}

type Page =
  | "overview"
  | "users"
  | "exercises"
  | "programs"
  | "food-products"
  | "moderation"
  | "tasks";

type AuthState =
  | "loading"
  | "login"
  | "authenticated"
  | "error";

const PAGE_TITLES: Record<Page, string> = {
  overview: "Обзор",
  users: "Пользователи",
  exercises: "Упражнения",
  programs: "Программы", 
  "food-products": "Продукты питания",
  moderation: "Модерация",
  tasks: "Задачи",
};

export default function AdminApp() {
  const [authState, setAuthState] =
    useState<AuthState>("loading");

  const [admin, setAdmin] = useState<AdminMe | null>(null);

  const [page, setPage] = useState<Page>("overview");

  const [dashboard, setDashboard] =
    useState<DashboardData | null>(null);

  const [users, setUsers] =
    useState<UserListResponse | null>(null);

  const [moderation, setModeration] =
    useState<ModerationResponse | null>(null);

  const [tasks, setTasks] = useState<AdminTask[]>([]);

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");

  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const loadAdmin = async () => {
    try {
      const data = await adminApi<AdminMe>(
        "/admin-auth/me",
      );

      setAdmin(data);
      setAuthState("authenticated");
    } catch {
      setAdmin(null);
      setAuthState("login");
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginError = params.get("error");

    if (loginError === "not_admin") {
      setError(
        "У этой Telegram-учётной записи нет административного доступа.",
      );
    } else if (loginError) {
      setError(
        "Не удалось выполнить вход через Telegram.",
      );
    }

    void loadAdmin();
  }, []);

  useEffect(() => {
    if (authState !== "authenticated") {
      return;
    }

    setError("");

    if (page === "overview") {
      void loadDashboard();
    }

    if (page === "users") {
      void loadUsers();
    }

    if (page === "moderation") {
      void loadModeration();
    }

    if (page === "tasks") {
      void loadTasks();
    }
  }, [authState, page, search, roleFilter, statusFilter]);

  const loadDashboard = async () => {
    try {
      const data = await adminApi<DashboardData>(
        "/admin/overview",
      );

      setDashboard(data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const loadUsers = async () => {
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "20",
      });

      if (search) params.set("q", search);
      if (roleFilter) params.set("role", roleFilter);
      if (statusFilter) params.set("status", statusFilter);

      const data = await adminApi<UserListResponse>(
        `/admin/users?${params.toString()}`,
      );

      setUsers(data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const loadModeration = async () => {
    try {
      const data = await adminApi<ModerationResponse>(
        "/admin/moderation",
      );

      setModeration(data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const loadTasks = async () => {
    try {
      const data = await adminApi<AdminTask[]>(
        "/admin/tasks",
      );

      setTasks(data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();

    setSearch(query.trim().replace(/^@/, "").toLowerCase());
  };

  const changeUserStatus = async (user: AdminUser) => {
    const status =
      user.status === "ACTIVE"
        ? "BLOCKED"
        : "ACTIVE";

    if (
      !window.confirm(
        `Изменить статус пользователя ${user.telegramUsername ? `@${user.telegramUsername}` : user.telegramUserId} на ${status}?`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await adminApi(`/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: { status },
      });

      setSuccess("Статус пользователя изменён.");

      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const changeUserRole = async (user: AdminUser) => {
    if (admin?.role !== "SUPER_ADMIN") {
      return;
    }

    const role = user.role === "ADMIN" ? "USER" : "ADMIN";

    if (
      !window.confirm(
        `Изменить роль пользователя на ${role}?`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await adminApi(`/admin/users/${user.id}/role`, {
        method: "PATCH",
        body: { role },
      });

      setSuccess("Роль пользователя изменена.");

      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const moderateItem = async (
    entityType:
      | "EXERCISE"
      | "WORKOUT_PROGRAM"
      | "FOOD_PRODUCT",
    item: ModerationItem,
    action: "APPROVE" | "REJECT",
  ) => {
    let comment: string | undefined;

    if (action === "REJECT") {
      const value = window.prompt(
        "Укажи причину отклонения:",
      );

      if (!value || value.trim().length < 3) {
        return;
      }

      comment = value.trim();
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await adminApi(
        `/admin/moderation/${entityType}/${item.id}`,
        {
          method: "PATCH",
          body: {
            action,
            comment,
          },
        },
      );

      setSuccess("Решение по материалу сохранено.");

      await loadModeration();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const assignTask = async (taskId: string) => {
    setBusy(true);

    try {
      await adminApi(`/admin/tasks/${taskId}/assign`, {
        method: "PATCH",
      });

      await loadTasks();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const changeTaskStatus = async (
    taskId: string,
    status: AdminTask["status"],
  ) => {
    setBusy(true);

    try {
      await adminApi(`/admin/tasks/${taskId}/status`, {
        method: "PATCH",
        body: { status },
      });

      await loadTasks();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);

    try {
      await adminApi("/admin-auth/logout", {
        method: "POST",
      });
    } catch (err) {
      setError(getErrorMessage(err));
      return;
    } finally {
      setBusy(false);
    }

    setAdmin(null);
    setAuthState("login");
  };

  if (authState === "loading") {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <div className="admin-mark">F</div>
          <h1>Fitness Admin</h1>
          <p>Проверяем административную сессию...</p>
        </div>
      </main>
    );
  }

  if (authState !== "authenticated" || !admin) {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <div className="admin-mark">F</div>

          <span className="admin-eyebrow">
            FITNESS MANAGEMENT
          </span>

          <h1>Панель администратора</h1>

          <p>
            Вход доступен только пользователям с
            административными правами.
          </p>

          {error && (
            <div className="admin-alert admin-alert-error">
              {error}
            </div>
          )}

          <button
            className="admin-primary-button"
            onClick={startAdminLogin}
          >
            Войти через Telegram
          </button>

          <a className="admin-back-link" href="/">
            Назад в приложение
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-mark">F</div>

          <div>
            <strong>Fitness</strong>
            <span>Administration</span>
          </div>
        </div>

        <nav className="admin-nav">
          {(
            [
              ["overview", "Обзор"],
              ["users", "Пользователи"],
              ["exercises", "Упражнения"],
              ["programs", "Программы"],
              ["food-products", "Продукты питания"],
              ["moderation", "Модерация"],
              ["tasks", "Задачи"],
            ] as const
          ).map(([key, title]) => (
            <button
              key={key}
              className={
                page === key
                  ? "admin-nav-item active"
                  : "admin-nav-item"
              }
              onClick={() => setPage(key)}
            >
              {title}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <a href="/" className="admin-back-link">
            Открыть Mini App
          </a>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-eyebrow">
              FITNESS MANAGEMENT
            </span>

            <h1>{PAGE_TITLES[page]}</h1>
          </div>

          <div className="admin-account">
            <div>
              <strong>
                {admin.firstName || "Administrator"}
              </strong>

              <span>{admin.role}</span>
            </div>

            <button
              className="admin-secondary-button"
              onClick={logout}
              disabled={busy}
            >
              Выйти
            </button>
          </div>
        </header>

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

        {page === "overview" && (
          <section className="admin-content">
            {dashboard ? (
              <>
                <div className="admin-stats-grid">
                  <StatCard
                    title="Всего пользователей"
                    value={dashboard.users.total}
                  />

                  <StatCard
                    title="Активные пользователи"
                    value={dashboard.users.active}
                  />

                  <StatCard
                    title="Заблокированные"
                    value={dashboard.users.blocked}
                  />

                  <StatCard
                    title="Администраторы"
                    value={dashboard.users.administrators}
                  />
                </div>

                <div className="admin-section-card">
                  <h2>Состояние системы</h2>

                  <div className="admin-overview-row">
                    <span>Ожидают модерации</span>
                    <strong>
                      {dashboard.moderation.total}
                    </strong>
                  </div>

                  <div className="admin-overview-row">
                    <span>Открытые административные задачи</span>
                    <strong>
                      {dashboard.adminTasks.open}
                    </strong>
                  </div>
                </div>
              </>
            ) : (
              <Loading />
            )}
          </section>
        )}

        {page === "users" && (
          <section className="admin-content">
            <form
              className="admin-filter-form"
              onSubmit={submitSearch}
            >
              <input
                placeholder="Поиск по Telegram username"
                value={query}
                onChange={(event) =>
                  setQuery(event.target.value)
                }
              />

              <select
                value={roleFilter}
                onChange={(event) =>
                  setRoleFilter(event.target.value)
                }
              >
                <option value="">Все роли</option>
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
              >
                <option value="">Все статусы</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="BLOCKED">BLOCKED</option>
                <option value="DELETED">DELETED</option>
              </select>

              <button
                className="admin-primary-button"
                type="submit"
                disabled={busy}
              >
                Найти
              </button>
            </form>

            {users ? (
              <div className="admin-table-card">
                <div className="admin-table-header">
                  <h2>Пользователи</h2>

                  <span>
                    Найдено: {users.pagination.total}
                  </span>
                </div>

                <div className="admin-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Пользователь</th>
                        <th>Telegram ID</th>
                        <th>Роль</th>
                        <th>Статус</th>
                        <th>Действия</th>
                      </tr>
                    </thead>

                    <tbody>
                      {users.items.map((user) => (
                        <tr key={user.id}>
                          <td>
                            <strong>
                              {user.firstName || "Без имени"}
                            </strong>

                            <span className="admin-table-subtitle">
                              {user.telegramUsername
                                ? `@${user.telegramUsername}`
                                : "Username не указан"}
                            </span>
                          </td>

                          <td>{user.telegramUserId}</td>

                          <td>
                            <span className="admin-role-badge">
                              {user.role}
                            </span>
                          </td>

                          <td>
                            <span className="admin-status-badge">
                              {user.status}
                            </span>
                          </td>

                          <td>
                            <div className="admin-actions">
                              {user.role !== "SUPER_ADMIN" && (
                                <>
                                  <button
                                    className="admin-small-button"
                                    onClick={() =>
                                      void changeUserStatus(user)
                                    }
                                    disabled={busy}
                                  >
                                    {user.status === "ACTIVE"
                                      ? "Блокировать"
                                      : "Активировать"}
                                  </button>

                                  {admin.role === "SUPER_ADMIN" && (
                                    <button
                                      className="admin-small-button"
                                      onClick={() =>
                                        void changeUserRole(user)
                                      }
                                      disabled={busy}
                                    >
                                      {user.role === "ADMIN"
                                        ? "Снять ADMIN"
                                        : "Назначить ADMIN"}
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}

                      {users.items.length === 0 && (
                        <tr>
                          <td colSpan={5}>
                            Пользователи не найдены.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <Loading />
            )}
          </section>
        )}

        {page === "exercises" && (
          <ExercisesPage />
        )}

        {page === "programs" && (
          <ProgramsPage />
        )}

        {page === "food-products" && (
          <FoodProductsPage />
        )}

        {page === "moderation" && (
          <section className="admin-content">
            {moderation ? (
              <>
                <div className="admin-section-heading">
                  <h2>Ожидают проверки</h2>
                  <span>{moderation.total}</span>
                </div>

                <ModerationGroup
                  title="Упражнения"
                  entityType="EXERCISE"
                  items={moderation.exercises}
                  onAction={moderateItem}
                  busy={busy}
                />

                <ModerationGroup
                  title="Программы тренировок"
                  entityType="WORKOUT_PROGRAM"
                  items={moderation.programs}
                  onAction={moderateItem}
                  busy={busy}
                />

                <ModerationGroup
                  title="Продукты питания"
                  entityType="FOOD_PRODUCT"
                  items={moderation.products}
                  onAction={moderateItem}
                  busy={busy}
                />
              </>
            ) : (
              <Loading />
            )}
          </section>
        )}

        {page === "tasks" && (
          <section className="admin-content">
            {tasks.length ? (
              <div className="admin-tasks-grid">
                {tasks.map((task) => (
                  <article
                    className="admin-task-card"
                    key={task.id}
                  >
                    <div className="admin-task-heading">
                      <strong>{task.title}</strong>
                      <span>{task.status}</span>
                    </div>

                    <p>{task.description}</p>

                    <div className="admin-task-items">
                      {task.items.map((item) => (
                        <div key={item.id}>
                          <strong>Рекомендация:</strong>{" "}
                          {item.recommendedAction}
                        </div>
                      ))}
                    </div>

                    <div className="admin-task-actions">
                      <button
                        className="admin-small-button"
                        disabled={busy}
                        onClick={() =>
                          void assignTask(task.id)
                        }
                      >
                        Взять задачу
                      </button>

                      <select
                        value={task.status}
                        disabled={busy}
                        onChange={(event) =>
                          void changeTaskStatus(
                            task.id,
                            event.target.value as AdminTask["status"],
                          )
                        }
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">
                          IN_PROGRESS
                        </option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="DISMISSED">
                          DISMISSED
                        </option>
                      </select>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-section-card">
                Административных задач пока нет.
              </div>
            )}
          </section>
        )}
      </section>
    </main>
  );
}

function StatCard({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <article className="admin-stat-card">
      <span>{title}</span>
      <strong>{value.toLocaleString("ru-RU")}</strong>
    </article>
  );
}

function ModerationGroup({
  title,
  entityType,
  items,
  onAction,
  busy,
}: {
  title: string;
  entityType:
    | "EXERCISE"
    | "WORKOUT_PROGRAM"
    | "FOOD_PRODUCT";
  items: ModerationItem[];
  onAction: (
    type: "EXERCISE" | "WORKOUT_PROGRAM" | "FOOD_PRODUCT",
    item: ModerationItem,
    action: "APPROVE" | "REJECT",
  ) => Promise<void>;
  busy: boolean;
}) {
  return (
    <div className="admin-moderation-group">
      <h3>{title}</h3>

      {items.length ? (
        items.map((item) => (
          <div className="admin-moderation-item" key={item.id}>
            <div>
              <strong>{item.name}</strong>
              <span>ID: {item.id}</span>
            </div>

            <div className="admin-actions">
              <button
                className="admin-small-button"
                disabled={busy}
                onClick={() =>
                  void onAction(entityType, item, "APPROVE")
                }
              >
                Одобрить
              </button>

              <button
                className="admin-small-button danger"
                disabled={busy}
                onClick={() =>
                  void onAction(entityType, item, "REJECT")
                }
              >
                Отклонить
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="admin-muted">
          Нет материалов, ожидающих проверки.
        </p>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div className="admin-loading">
      Загружаем данные...
    </div>
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Произошла непредвиденная ошибка.";
}