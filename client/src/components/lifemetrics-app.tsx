"use client";

import { RefreshCw, ServerCrash, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnalyticsPanel } from "@/components/analytics-panel";
import { DisciplinePanel } from "@/components/discipline-panel";
import { type AppTab, HeaderBar } from "@/components/header-bar";
import { NutritionPanel } from "@/components/nutrition-panel";
import { ScoreCard } from "@/components/score-card";
import { SplitPlanner } from "@/components/split-planner";
import { WorkoutPanel } from "@/components/workout-panel";
import {
  addDailyExercise,
  addMealEntry,
  addSplitExercise,
  createPointRule,
  deleteDailyExercise,
  deleteHabitEvent,
  deleteMealEntry,
  deleteSplitExercise,
  fetchAnalytics,
  fetchDashboard,
  logHabitEvent,
  reorderDailyExercises,
  reorderSplitExercises,
  updateDailyExercise,
  updateDailyWorkout,
  updateNutritionTargets,
  updatePointRule,
  updateSplitExercise,
  updateWeeklySplit,
} from "@/lib/api";
import { formatReadableDate, todayIsoDate } from "@/lib/dates";
import type { AnalyticsSummary, DashboardSummary } from "@/lib/types";

interface PointToast {
  id: number;
  delta: number;
  message: string;
}

export function LifeMetricsApp() {
  const [todayDate, setTodayDate] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [activeTab, setActiveTab] = useState<AppTab>("today");
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [toasts, setToasts] = useState<PointToast[]>([]);
  const toastIdRef = useRef(0);
  const lastNetScoreRef = useRef<number | null>(null);

  const pushToast = useCallback((delta: number, message: string) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, delta, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const loadDashboard = useCallback(
    async (
      targetDate: string,
      options?: { signal?: AbortSignal; toastLabel?: string },
    ) => {
      try {
        const res = await fetchDashboard(targetDate, options?.signal);
        const prevNet = lastNetScoreRef.current;
        const nextNet = res.data.score.net_points;
        lastNetScoreRef.current = nextNet;
        setDashboard(res.data);
        setLatencyMs(res.roundTripMs);
        setError(null);

        if (options?.toastLabel && prevNet !== null && nextNet !== prevNet) {
          pushToast(nextNet - prevNet, options.toastLabel);
        } else if (options?.toastLabel && res.data.score.perfect_protocol) {
          pushToast(100, "100/100 Perfect Protocol!");
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Could not reach Python backend.",
        );
      } finally {
        setLoading(false);
      }
    },
    [pushToast],
  );

  const loadAnalytics = useCallback(
    async (targetDate: string, signal?: AbortSignal) => {
      setAnalyticsLoading(true);
      try {
        const res = await fetchAnalytics(targetDate, 14, signal);
        setAnalytics(res.data);
        setLatencyMs(res.roundTripMs);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const currentToday = todayIsoDate();
    setTodayDate(currentToday);
    setSelectedDate((prev) => prev || currentToday);
  }, []);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }
    const controller = new AbortController();
    lastNetScoreRef.current = null;
    setLoading(true);
    void loadDashboard(selectedDate, { signal: controller.signal });
    return () => controller.abort();
  }, [selectedDate, loadDashboard]);

  useEffect(() => {
    if (activeTab !== "analytics" || !selectedDate) {
      return;
    }
    const controller = new AbortController();
    void loadAnalytics(selectedDate, controller.signal);
    return () => controller.abort();
  }, [activeTab, selectedDate, loadAnalytics]);

  async function mutate(
    action: () => Promise<unknown>,
    toastLabel?: string,
  ): Promise<void> {
    setBusy(true);
    try {
      await action();
      await loadDashboard(selectedDate, { toastLabel });
      if (activeTab === "analytics") {
        await loadAnalytics(selectedDate);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const quickHabits =
    dashboard?.rules.filter(
      (r) => r.active && r.category === "habit" && r.points > 0,
    ) ?? [];

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedDate={selectedDate}
        todayDate={todayDate}
        onSelectDate={setSelectedDate}
        totalPoints={dashboard?.total_points ?? 0}
        gymStreak={dashboard?.gym_streak ?? 0}
        cleanStreak={dashboard?.clean_streak ?? 0}
        latencyMs={latencyMs}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200">
            <div className="flex items-center gap-3">
              <ServerCrash className="h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <p className="font-semibold">Backend Connection Issue</p>
                <p className="text-rose-300/90">
                  {error} Start server with{" "}
                  <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono">
                    uv --directory server run server-dev
                  </code>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadDashboard(selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-rose-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : null}

        {loading && !dashboard ? (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="h-96 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
              <div className="h-96 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
            </div>
          </div>
        ) : dashboard ? (
          <>
            {activeTab === "today" ? (
              <div className="space-y-5">
                <ScoreCard
                  score={dashboard.score}
                  busy={busy}
                  onDeleteEvent={(eventId) =>
                    void mutate(
                      () => deleteHabitEvent(eventId),
                      "Updated habit ledger",
                    )
                  }
                />

                {/* Quick Habit & Relapse Shortcut Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-[#0e1219] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                      Quick Habits:
                    </span>
                    {quickHabits.slice(0, 5).map((rule) => (
                      <button
                        key={rule.id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void mutate(
                            () =>
                              logHabitEvent(selectedDate, { rule_id: rule.id }),
                            rule.title,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs text-zinc-200 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/10 disabled:opacity-50"
                      >
                        <span>{rule.title}</span>
                        <span className="font-mono text-[11px] text-emerald-400">
                          +{rule.points}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("discipline")}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
                  >
                    Penalties &amp; Rules (-5 / -50 / -1000)
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                  <div className="xl:col-span-6">
                    <WorkoutPanel
                      key={dashboard.log_date}
                      workout={dashboard.workout}
                      splits={dashboard.splits}
                      onUpdateWorkout={(payload) =>
                        mutate(
                          () => updateDailyWorkout(selectedDate, payload),
                          "Workout updated",
                        )
                      }
                      onUpdateExercise={(exerciseId, payload) =>
                        mutate(
                          () => updateDailyExercise(exerciseId, payload),
                          payload.status === "skipped"
                            ? "Skipped exercise"
                            : "Set progress updated",
                        )
                      }
                      onAddExercise={(payload) =>
                        mutate(
                          () => addDailyExercise(selectedDate, payload),
                          "Exercise added",
                        )
                      }
                      onDeleteExercise={(exerciseId) =>
                        mutate(
                          () => deleteDailyExercise(exerciseId),
                          "Exercise removed",
                        )
                      }
                      onReorderExercises={(exerciseIds) =>
                        mutate(() =>
                          reorderDailyExercises(selectedDate, exerciseIds),
                        )
                      }
                    />
                  </div>

                  <div className="xl:col-span-6">
                    <NutritionPanel
                      nutrition={dashboard.nutrition}
                      onAddMeal={(payload) =>
                        mutate(
                          () => addMealEntry(selectedDate, payload),
                          `Logged ${payload.name}`,
                        )
                      }
                      onDeleteMeal={(mealId) =>
                        mutate(() => deleteMealEntry(mealId), "Meal removed")
                      }
                      onUpdateTargets={(payload) =>
                        mutate(
                          () => updateNutritionTargets(payload),
                          "Nutrition targets updated",
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "splits" ? (
              <SplitPlanner
                splits={dashboard.splits}
                selectedDateLabel={formatReadableDate(selectedDate)}
                onUpdateSplit={(weekday, payload) =>
                  mutate(
                    () => updateWeeklySplit(weekday, payload),
                    "Weekly split updated",
                  )
                }
                onAddSplitExercise={(weekday, payload) =>
                  mutate(
                    () => addSplitExercise(weekday, payload),
                    "Template exercise added",
                  )
                }
                onUpdateSplitExercise={(exerciseId, payload) =>
                  mutate(() => updateSplitExercise(exerciseId, payload))
                }
                onDeleteSplitExercise={(exerciseId) =>
                  mutate(() => deleteSplitExercise(exerciseId))
                }
                onReorderSplitExercises={(weekday, exerciseIds) =>
                  mutate(() => reorderSplitExercises(weekday, exerciseIds))
                }
                onApplyToSelectedDate={async (weekday) => {
                  await mutate(
                    () =>
                      updateDailyWorkout(selectedDate, {
                        apply_split_weekday: weekday,
                      }),
                    "Loaded split onto today",
                  );
                  setActiveTab("today");
                }}
              />
            ) : null}

            {activeTab === "nutrition" ? (
              <NutritionPanel
                nutrition={dashboard.nutrition}
                onAddMeal={(payload) =>
                  mutate(
                    () => addMealEntry(selectedDate, payload),
                    `Logged ${payload.name}`,
                  )
                }
                onDeleteMeal={(mealId) =>
                  mutate(() => deleteMealEntry(mealId), "Meal removed")
                }
                onUpdateTargets={(payload) =>
                  mutate(
                    () => updateNutritionTargets(payload),
                    "Nutrition targets updated",
                  )
                }
              />
            ) : null}

            {activeTab === "discipline" ? (
              <DisciplinePanel
                rules={dashboard.rules}
                events={dashboard.score.events}
                onLogEvent={(payload) =>
                  mutate(
                    () => logHabitEvent(selectedDate, payload),
                    "Discipline ledger updated",
                  )
                }
                onDeleteEvent={(eventId) =>
                  mutate(
                    () => deleteHabitEvent(eventId),
                    "Removed ledger entry",
                  )
                }
                onCreateRule={(payload) =>
                  mutate(
                    () => createPointRule(payload),
                    `Added rule: ${payload.title}`,
                  )
                }
                onUpdateRule={(ruleId, payload) =>
                  mutate(
                    () => updatePointRule(ruleId, payload),
                    "Updated scoring rule",
                  )
                }
              />
            ) : null}

            {activeTab === "analytics" ? (
              <AnalyticsPanel
                analytics={analytics}
                loading={analyticsLoading}
                onSelectDate={(isoDate) => {
                  setSelectedDate(isoDate);
                  setActiveTab("today");
                }}
              />
            ) : null}
          </>
        ) : null}
      </main>

      {/* Point Delta Toasts */}
      {toasts.length > 0 ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md ${
                toast.delta >= 0
                  ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
                  : "border-rose-500/40 bg-rose-950/90 text-rose-100"
              }`}
            >
              <span className="font-mono text-sm font-bold tabular-nums">
                {toast.delta > 0 ? `+${toast.delta}` : toast.delta} pts
              </span>
              <span className="opacity-90">{toast.message}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
