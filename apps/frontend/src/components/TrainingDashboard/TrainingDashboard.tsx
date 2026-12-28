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

import WorkoutSession from "../WorkoutSession/WorkoutSession";

import PersonalProgramEditor from "../PersonalProgramEditor/PersonalProgramEditor";
import BodyMeasurements from "../BodyMeasurements/BodyMeasurements";

import "./TrainingDashboard.css";

type Weekday =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

type AssignmentStatus =
  | "ACTIVE"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED";

type WorkoutStatus =
  | "PLANNED"
  | "COMPLETED"
  | "SKIPPED"
  | "CANCELLED";

interface AssignmentSummary {
  id: string;
  programId: string;
  programName: string;
  sourceProgramVersion: number;
  startDate: string;
  status: AssignmentStatus;
  pausedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  trainingWeekdays: Weekday[];
  trainingDaysPerWeek: number;
  totalDays: number;
}

interface AssignmentListResponse {
  items: AssignmentSummary[];
  total: number;
  activeAssignmentId: string | null;
}

interface CalendarExercise {
  id: string;
  name: string;
  sortOrder: number;
  targetSets: number | null;
  repsMin: number | null;
  repsMax: number | null;
  targetDurationSeconds: number | null;
  restSeconds: number | null;
  notes: string | null;
}

interface CalendarWorkout {
  id: string;
  date: string;
  status: WorkoutStatus;

  completedAt: string | null;

  assignmentId: string;
  programName: string;
  sourceProgramVersion: number | null;

  weekNumber: number | null;
  slotNumber: number | null;
  weekday: Weekday | null;

  title: string;
  isRestDay: boolean;
  notes: string | null;

  exercises: CalendarExercise[];
}

interface CalendarResponse {
  from: string;
  to: string;
  items: CalendarWorkout[];
  total: number;
}

interface WorkoutHistoryItem {
  id: string;

  scheduledWorkoutId: string | null;

  status:
    | "IN_PROGRESS"
    | "COMPLETED"
    | "CANCELLED";

  startedAt: string;
  completedAt: string | null;

  durationSeconds: number | null;

  notes: string | null;

  exerciseCount: number;

  totalSetCount: number;

  completedSetCount: number;
}

interface WorkoutHistoryResponse {
  items: WorkoutHistoryItem[];
  total: number;
}

interface TrainingDashboardProps {
  accessToken: string;
  timezone: string;
}

const DAYS_OF_WEEK = [
  { value: "MONDAY", label: "Пн" },
  { value: "TUESDAY", label: "Вт" },
  { value: "WEDNESDAY", label: "Ср" },
  { value: "THURSDAY", label: "Чт" },
  { value: "FRIDAY", label: "Пт" },
  { value: "SATURDAY", label: "Сб" },
  { value: "SUNDAY", label: "Вс" },
] as const;

const MONTHS_RU = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

const WORKOUT_STATUS_LABELS: Record<
  WorkoutStatus,
  string
> = {
  PLANNED: "Запланирована",
  COMPLETED: "Выполнена",
  SKIPPED: "Пропущена",
  CANCELLED: "Отменена",
};

function dateOnly(
  date: Date,
): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function parseDateOnly(
  value: string,
): Date {
  const [year, month, day] = value
    .split("-")
    .map(Number);

  return new Date(
    Date.UTC(year, month - 1, day),
  );
}

function addDays(
  value: string,
  count: number,
): string {
  const date = parseDateOnly(value);

  date.setUTCDate(
    date.getUTCDate() + count,
  );

  return dateOnly(date);
}

function currentDateInTimezone(
  timezone: string,
): string {
  try {
    const formatter = new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: timezone || "UTC",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      },
    );

    const parts = formatter.formatToParts(
      new Date(),
    );

    const year = parts.find(
      (part) => part.type === "year",
    )?.value;

    const month = parts.find(
      (part) => part.type === "month",
    )?.value;

    const day = parts.find(
      (part) => part.type === "day",
    )?.value;

    return `${year}-${month}-${day}`;
  } catch {
    return dateOnly(new Date());
  }
}

function monthRange(
  monthStart: string,
): {
  from: string;
  to: string;
} {
  const date = parseDateOnly(monthStart);

  const firstDay = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      1,
    ),
  );

  const lastDay = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      0,
    ),
  );

  return {
    from: dateOnly(firstDay),
    to: dateOnly(lastDay),
  };
}

function monthGrid(
  monthStart: string,
): string[] {
  const first = parseDateOnly(monthStart);

  const mondayOffset =
    (first.getUTCDay() + 6) % 7;

  const gridStart = addDays(
    monthStart,
    -mondayOffset,
  );

  return Array.from(
    { length: 42 },
    (_, index) =>
      addDays(gridStart, index),
  );
}

function changeMonth(
  value: string,
  delta: number,
): string {
  const current = parseDateOnly(value);

  return dateOnly(
    new Date(
      Date.UTC(
        current.getUTCFullYear(),
        current.getUTCMonth() + delta,
        1,
      ),
    ),
  );
}

function formatDate(
  value: string,
): string {
  const date = parseDateOnly(value);

  return new Intl.DateTimeFormat(
    "ru-RU",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(date);
}

function getDayNumber(
  value: string,
): number {
  return parseDateOnly(value).getUTCDate();
}

export default function TrainingDashboard({
  accessToken,
  timezone,
}: TrainingDashboardProps) {
  const [assignments, setAssignments] =
    useState<AssignmentSummary[]>([]);

  const [events, setEvents] =
    useState<CalendarWorkout[]>([]);

  const [monthStart, setMonthStart] =
    useState(() => {
      const today = parseDateOnly(
        currentDateInTimezone(timezone),
      );

      return dateOnly(
        new Date(
          Date.UTC(
            today.getUTCFullYear(),
            today.getUTCMonth(),
            1,
          ),
        ),
      );
    });

  const [selectedDate, setSelectedDate] =
    useState(
      () => currentDateInTimezone(timezone),
    );

  const [selectedWeekdays, setSelectedWeekdays] =
    useState<Weekday[]>([]);

  const [rescheduling, setRescheduling] =
    useState<CalendarWorkout | null>(null);

  const [rescheduleDate, setRescheduleDate] =
    useState("");

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [history, setHistory] = useState<WorkoutHistoryItem[]>([]);

  const [openedSession, setOpenedSession] =
    useState<{
      id: string;
      readOnly: boolean;
    } | null>(null);

  const [showPersonalEditor, setShowPersonalEditor] = useState(false);

  // ---------------------------------------------------------------------------
  // DERIVED DATA
  // ---------------------------------------------------------------------------

  const activeAssignment =
    assignments.find(
      (item) => item.status === "ACTIVE",
    ) ?? null;

  const pausedAssignments =
    assignments.filter(
      (item) => item.status === "PAUSED",
    );

  const inactiveAssignments =
    assignments.filter(
      (item) =>
        item.status === "COMPLETED" ||
        item.status === "CANCELLED",
    );

  const range = useMemo(
    () => monthRange(monthStart),
    [monthStart],
  );

  const gridDates = useMemo(
    () => monthGrid(monthStart),
    [monthStart],
  );

  const eventsForSelectedDate = events.filter(
    (event) => event.date === selectedDate,
  );

  const monthNumber =
    parseDateOnly(monthStart).getUTCMonth();

  const yearNumber =
    parseDateOnly(monthStart).getUTCFullYear();

  // ---------------------------------------------------------------------------
  // LOAD DATA
  // ---------------------------------------------------------------------------

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        assignmentResponse,
        calendarResponse,
        historyResponse,
      ] = await Promise.all([
        apiRequest<AssignmentListResponse>(
          "/me/program-assignments",
          {
            accessToken,
          },
        ),

        apiRequest<CalendarResponse>(
          `/me/calendar?from=${range.from}&to=${range.to}&limit=50`,
          {
            accessToken,
          },
        ),

        apiRequest<WorkoutHistoryResponse>(
          "/me/workout-history?limit=30",
          {
            accessToken,
          },
        ),
      ]);

      setAssignments(assignmentResponse.items);

      setEvents(calendarResponse.items);

      setHistory(historyResponse.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить календарь.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    accessToken,
    range.from,
    range.to,
  ]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const handleAssignmentChanged = () => {
      void loadDashboard();
    };

    window.addEventListener(
      "training:assignment-changed",
      handleAssignmentChanged,
    );

    return () => {
      window.removeEventListener(
        "training:assignment-changed",
        handleAssignmentChanged,
      );
    };
  }, [loadDashboard]);

  useEffect(() => {
    setSelectedDate(
      currentDateInTimezone(timezone),
    );
  }, [timezone]);

  useEffect(() => {
    setSelectedWeekdays(
      activeAssignment?.trainingWeekdays ?? [],
    );
  }, [
    activeAssignment?.id,
    activeAssignment?.trainingWeekdays.join(","),
  ]);

  // ---------------------------------------------------------------------------
  // ASSIGNMENT ACTIONS
  // ---------------------------------------------------------------------------

  const executeAssignmentAction = async (
    assignment: AssignmentSummary,
    action: "pause" | "resume" | "complete",
  ) => {
    if (action === "complete") {
      if (
        !window.confirm(
          "Завершить текущую программу? Будущие тренировки будут отменены.",
        )
      ) {
        return;
      }
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const messages = {
        pause: "Программа поставлена на паузу.",
        resume: "Программа возобновлена.",
        complete: "Программа завершена.",
      };

      await apiRequest(
        `/me/program-assignments/${assignment.id}/${action}`,
        {
          method: "POST",
          accessToken,
        },
      );

      setSuccess(messages[action]);

      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось изменить состояние программы.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // UPDATE REGULAR WEEKDAYS
  // ---------------------------------------------------------------------------

  const toggleWeekday = (
    weekday: Weekday,
  ) => {
    setSelectedWeekdays((current) =>
      current.includes(weekday)
        ? current.filter(
            (item) => item !== weekday,
          )
        : [...current, weekday],
    );
  };

  const saveWeekdays = async () => {
    if (!activeAssignment) {
      return;
    }

    if (
      selectedWeekdays.length !==
      activeAssignment.trainingDaysPerWeek
    ) {
      setError(
        `Необходимо выбрать ${activeAssignment.trainingDaysPerWeek} тренировочных дней.`,
      );

      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/me/program-assignments/${activeAssignment.id}/schedule`,
        {
          method: "PUT",
          accessToken,
          body: {
            trainingWeekdays: selectedWeekdays,
          },
        },
      );

      setSuccess(
        "Расписание тренировок обновлено.",
      );

      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось изменить расписание.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // RESCHEDULE ONE WORKOUT
  // ---------------------------------------------------------------------------

  const openReschedule = (
    event: CalendarWorkout,
  ) => {
    setRescheduling(event);
    setRescheduleDate(event.date);
  };

  const submitReschedule = async (
    formEvent: FormEvent,
  ) => {
    formEvent.preventDefault();

    if (!rescheduling) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiRequest(
        `/me/scheduled-workouts/${rescheduling.id}/reschedule`,
        {
          method: "PATCH",
          accessToken,
          body: {
            newDate: rescheduleDate,
          },
        },
      );

      setRescheduling(null);

      setSuccess(
        "Тренировка перенесена.",
      );

      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось перенести тренировку.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // START WORKOUT
  // ---------------------------------------------------------------------------

  const startWorkout = async (
    event: CalendarWorkout,
  ) => {
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest<{
        success: boolean;
        session: {
          id: string;
          status: string;
        };
      }>(
        `/me/scheduled-workouts/${event.id}/start`,
        {
          method: "POST",
          accessToken,
        },
      );

      setOpenedSession({
        id: result.session.id,
        readOnly: result.session.status !== "IN_PROGRESS",
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось начать тренировку.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // SKIP WORKOUT
  // ---------------------------------------------------------------------------

  const skipWorkout = async (
    event: CalendarWorkout,
  ) => {
    if (
      !window.confirm(
        `Пропустить тренировку «${event.title}»?`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiRequest(
        `/me/scheduled-workouts/${event.id}/skip`,
        {
          method: "POST",
          accessToken,
        },
      );

      setSuccess(
        "Тренировка отмечена как пропущенная.",
      );

      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось пропустить тренировку.",
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // OPEN WORKOUT HISTORY
  // ---------------------------------------------------------------------------

  const openHistorySession = (
    session: WorkoutHistoryItem,
  ) => {
    setOpenedSession({
      id: session.id,
      readOnly: true,
    });
  };

  // ---------------------------------------------------------------------------
  // MONTH NAVIGATION
  // ---------------------------------------------------------------------------

  const navigateMonth = (
    delta: number,
  ) => {
    const nextMonth = changeMonth(
      monthStart,
      delta,
    );

    setMonthStart(nextMonth);

    setSelectedDate(nextMonth);
    setRescheduling(null);
  };

  const today = currentDateInTimezone(
    timezone,
  );

  if (openedSession) {
    return (
      <WorkoutSession
        accessToken={accessToken}
        sessionId={openedSession.id}
        readOnly={openedSession.readOnly}
        onClose={() => {
          setOpenedSession(null);
          void loadDashboard();
        }}
        onChanged={() => {
          void loadDashboard();
        }}
      />
    );
  }

  if (
    showPersonalEditor &&
    activeAssignment
  ) {
    return (
      <PersonalProgramEditor
        accessToken={accessToken}
        assignmentId={activeAssignment.id}
        onClose={() =>
          setShowPersonalEditor(false)
        }
        onSaved={() => {
          void loadDashboard();
        }}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------------------------

  return (
    <section className="app-card training-dashboard">
      <div className="training-dashboard-heading">
        <div>
          <span>MY TRAINING</span>

          <h2>Мои тренировки</h2>

          <p>
            Управляй программой и следи за расписанием.
          </p>
        </div>

        <button
          type="button"
          className="training-refresh-button"
          onClick={() =>
            void loadDashboard()
          }
          disabled={loading}
        >
          Обновить
        </button>
      </div>

      {error && (
        <div className="training-message error">
          {error}
        </div>
      )}

      {success && (
        <div className="training-message success">
          {success}
        </div>
      )}

      {loading ? (
        <div className="training-empty">
          Загружаем данные...
        </div>
      ) : (
        <>
          {/* ACTIVE PROGRAM */}

          <section className="training-section">
            <div className="training-section-heading">
              <h3>Активная программа</h3>
            </div>

            {activeAssignment ? (
              <div className="training-assignment-card active">
                <div className="training-assignment-top">
                  <div>
                    <span>ACTIVE</span>

                    <h3>
                      {activeAssignment.programName}
                    </h3>
                  </div>

                  <strong>
                    {activeAssignment.startDate}
                  </strong>
                </div>

                <div className="training-assignment-info">
                  <span>
                    Версия шаблона: {activeAssignment.sourceProgramVersion}
                  </span>

                  <span>
                    Тренировок в неделю: {activeAssignment.trainingDaysPerWeek}
                  </span>
                </div>

                <div className="training-assignment-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      void executeAssignmentAction(
                        activeAssignment,
                        "pause",
                      )
                    }
                  >
                    Пауза
                  </button>

                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() =>
                      void executeAssignmentAction(
                        activeAssignment,
                        "complete",
                      )
                    }
                  >
                    Завершить программу
                  </button>

                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      setShowPersonalEditor(true)
                    }
                  >
                    Изменить программу
                  </button>
                </div>

                <div className="training-weekday-editor">
                  <h4>Регулярные дни тренировок</h4>

                  <p>
                    Выбери {activeAssignment.trainingDaysPerWeek}{" "}
                    {activeAssignment.trainingDaysPerWeek === 1
                      ? "день"
                      : "дня"}{" "}
                    недели. Только будущие запланированные занятия
                    будут перестроены.
                  </p>

                  <div className="training-weekday-options">
                    {DAYS_OF_WEEK.map((day) => (
                      <label key={day.value}>
                        <input
                          type="checkbox"
                          checked={selectedWeekdays.includes(
                            day.value,
                          )}
                          onChange={() =>
                            toggleWeekday(day.value)
                          }
                        />

                        <span>{day.label}</span>
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void saveWeekdays()
                    }
                    disabled={
                      busy ||
                      selectedWeekdays.length !==
                        activeAssignment.trainingDaysPerWeek
                    }
                  >
                    Сохранить дни недели
                  </button>
                </div>
              </div>
            ) : (
              <div className="training-empty">
                Сейчас нет активной программы.
                Открой каталог программ, чтобы подключить новую.
              </div>
            )}
          </section>

          {/* PAUSED PROGRAMS */}

          <section className="training-section">
            <div className="training-section-heading">
              <h3>Приостановленные программы</h3>

              <span>{pausedAssignments.length}</span>
            </div>

            {pausedAssignments.length === 0 ? (
              <div className="training-empty compact">
                Приостановленных программ нет.
              </div>
            ) : (
              <div className="training-assignments-list">
                {pausedAssignments.map((assignment) => (
                  <article
                    className="training-assignment-row"
                    key={assignment.id}
                  >
                    <div>
                      <strong>
                        {assignment.programName}
                      </strong>

                      <span>
                        Начало: {assignment.startDate}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void executeAssignmentAction(
                          assignment,
                          "resume",
                        )
                      }
                    >
                      Возобновить
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* CALENDAR */}

          <section className="training-section training-calendar-section">
            <div className="training-calendar-heading">
              <div>
                <h3>Календарь тренировок</h3>

                <p>
                  Запланированные и прошедшие занятия.
                </p>
              </div>

              <div className="training-month-navigation">
                <button
                  type="button"
                  onClick={() =>
                    navigateMonth(-1)
                  }
                >
                  ‹
                </button>

                <strong>
                  {MONTHS_RU[monthNumber]} {yearNumber}
                </strong>

                <button
                  type="button"
                  onClick={() =>
                    navigateMonth(1)
                  }
                >
                  ›
                </button>
              </div>
            </div>

            <div className="training-calendar">
              <div className="training-calendar-weekdays">
                {DAYS_OF_WEEK.map((day) => (
                  <div key={day.value}>
                    {day.label}
                  </div>
                ))}
              </div>

              <div className="training-calendar-grid">
                {gridDates.map((date) => {
                  const dateMonth =
                    parseDateOnly(date).getUTCMonth();

                  const dayEvents =
                    events.filter(
                      (event) =>
                        event.date === date,
                    );

                  const isCurrentMonth =
                    dateMonth === monthNumber;

                  return (
                    <button
                      type="button"
                      key={date}
                      className={[
                        "training-calendar-day",
                        isCurrentMonth ? "" : "outside",
                        date === selectedDate ? "selected" : "",
                        date === today ? "today" : "",
                        dayEvents.length > 0 ? "has-events" : "",
                      ].join(" ")}
                      onClick={() =>
                        setSelectedDate(date)
                      }
                    >
                      <span>
                        {getDayNumber(date)}
                      </span>

                      {dayEvents.length > 0 && (
                        <small>
                          {dayEvents.length}
                        </small>
                      )}

                      {dayEvents.some(
                        (item) => item.status === "COMPLETED",
                      ) && (
                        <i className="completed-dot" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="training-calendar-legend">
              <span>
                <i className="planned-dot" />
                Запланирована
              </span>

              <span>
                <i className="completed-dot" />
                Выполнена
              </span>

              <span>
                <i className="skipped-dot" />
                Пропущена
              </span>
            </div>

            <div className="training-selected-date">
              <h4>
                {formatDate(selectedDate)}
              </h4>

              {eventsForSelectedDate.length === 0 ? (
                <p className="training-empty compact">
                  На эту дату тренировок нет.
                </p>
              ) : (
                eventsForSelectedDate.map((event) => (
                  <article
                    className="training-event-card"
                    key={event.id}
                  >
                    <div className="training-event-heading">
                      <div>
                        <strong>{event.title}</strong>

                        <span>{event.programName}</span>
                      </div>

                      <span
                        className={`training-event-status ${event.status.toLowerCase()}`}
                      >
                        {WORKOUT_STATUS_LABELS[event.status]}
                      </span>
                    </div>

                    {event.notes && (
                      <p>{event.notes}</p>
                    )}

                    {event.exercises.length > 0 && (
                      <div className="training-event-exercises">
                        {event.exercises.map((exercise) => (
                          <div key={exercise.id}>
                            <strong>{exercise.name}</strong>

                            <span>
                              {exercise.targetSets !== null &&
                                `${exercise.targetSets} подходов`}

                              {exercise.repsMin !== null &&
                                ` · ${exercise.repsMin}–${exercise.repsMax}`}

                              {exercise.targetDurationSeconds !== null &&
                                ` · ${exercise.targetDurationSeconds} сек.`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {event.status === "PLANNED" && (
                      <div className="training-event-actions">
                        <button
                          type="button"
                          className="training-start-button"
                          disabled={busy}
                          onClick={() =>
                            void startWorkout(event)
                          }
                        >
                          Начать / продолжить
                        </button>

                        <button
                          type="button"
                          className="training-reschedule-button"
                          disabled={busy}
                          onClick={() =>
                            openReschedule(event)
                          }
                        >
                          Перенести
                        </button>

                        <button
                          type="button"
                          className="training-skip-button"
                          disabled={busy}
                          onClick={() =>
                            void skipWorkout(event)
                          }
                        >
                          Пропустить
                        </button>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>

            {rescheduling && (
              <form
                className="training-reschedule-form"
                onSubmit={submitReschedule}
              >
                <h4>Перенос тренировки</h4>

                <p>
                  {rescheduling.title}
                </p>

                <label>
                  Новая дата

                  <input
                    type="date"
                    value={rescheduleDate}
                    min={today}
                    onChange={(event) =>
                      setRescheduleDate(
                        event.target.value,
                      )
                    }
                    required
                  />
                </label>

                <div>
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      !rescheduleDate
                    }
                  >
                    Сохранить перенос
                  </button>

                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      setRescheduling(null)
                    }
                    disabled={busy}
                  >
                    Отмена
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* HISTORY */}

          <section className="training-section">
            <div className="training-section-heading">
              <h3>Завершённые и отменённые программы</h3>

              <span>{inactiveAssignments.length}</span>
            </div>

            {inactiveAssignments.length > 0 && (
              <div className="training-assignments-list">
                {inactiveAssignments.map((assignment) => (
                  <article
                    className="training-assignment-row"
                    key={assignment.id}
                  >
                    <div>
                      <strong>
                        {assignment.programName}
                      </strong>

                      <span>
                        {assignment.status}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <div className="training-workout-history">
            <h4>История тренировок</h4>

            {history.length === 0 ? (
              <div className="training-empty compact">
                Выполненных тренировок пока нет.
              </div>
            ) : (
              history.map((session) => (
                <button
                  type="button"
                  key={session.id}
                  className="training-history-row"
                  onClick={() =>
                    openHistorySession(session)
                  }
                >
                  <div>
                    <strong>
                      {new Date(
                        session.startedAt,
                      ).toLocaleDateString("ru-RU")}
                    </strong>

                    <span>
                      {session.status === "COMPLETED"
                        ? "Выполнена"
                        : session.status === "CANCELLED"
                          ? "Прервана"
                          : "Выполняется"}
                    </span>
                  </div>

                  <div>
                    <strong>
                      {session.exerciseCount} упражн.
                    </strong>

                    <span>
                      {session.completedSetCount} / {session.totalSetCount} подходов
                    </span>
                  </div>

                  <span>
                    {session.durationSeconds !== null
                      ? `${Math.floor(session.durationSeconds / 60)} мин.`
                      : "—"}
                  </span>

                  <span>Подробнее →</span>
                </button>
              ))
            )}
          </div>

          <BodyMeasurements accessToken={accessToken} />
        </>
      )}
    </section>
  );
}