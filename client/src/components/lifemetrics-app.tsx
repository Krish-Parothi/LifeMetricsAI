"use client";

import {
  AlertOctagon,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnalyticsPanel } from "@/components/analytics-panel";
import { type AppTab, HeaderBar } from "@/components/header-bar";
import { NutritionPanel } from "@/components/nutrition-panel";
import { ScoreCard } from "@/components/score-card";
import { SplitPlanner } from "@/components/split-planner";
import { WorkoutPanel } from "@/components/workout-panel";
import {
  addDailyExercise,
  addMealEntry,
  addSplitExercise,
  deleteDailyExercise,
  deleteHabitEvent,
  deleteMealEntry,
  deleteSplitExercise,
  fetchAnalytics,
  fetchDashboard,
  logHabitEvent,
  reorderSplitExercises,
  updateDailyExercise,
  updateDailyWorkout,
  updateSplitExercise,
  updateWeeklySplit,
} from "@/lib/api";
import { formatReadableDate, todayIsoDate } from "@/lib/dates";
import type {
  AnalyticsSummary,
  DashboardSummary,
  PointRule,
} from "@/lib/types";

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
  const [confirmRelapse, setConfirmRelapse] = useState<PointRule | null>(null);
  const [toasts, setToasts] = useState<PointToast[]>([]);
  const toastIdRef = useRef(0);
  const lastNetScoreRef = useRef<number | null>(null);

  const pushToast = useCallback((delta: number, message: string) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, delta, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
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
        setError(null);

        if (options?.toastLabel && prevNet !== null && nextNet !== prevNet) {
          pushToast(nextNet - prevNet, options.toastLabel);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Could not reach backend.",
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
    if (activeTab !== "progress" || !selectedDate) {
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
      if (activeTab === "progress") {
        await loadAnalytics(selectedDate);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const habitRules =
    dashboard?.rules.filter(
      (r) => r.active && r.category === "habit" && r.points > 0,
    ) ?? [];
  const penaltyRules =
    dashboard?.rules.filter(
      (r) =>
        r.active &&
        r.points < 0 &&
        r.slug !== "missed_gym" &&
        r.slug !== "missed_item",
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
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <div className="flex items-center gap-2.5">
              <ServerCrash className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                {error} · Run{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono">
                  uv --directory server run uvicorn server.app:app --reload
                </code>
              </span>
            </div>
            <button
              type="button"
              onClick={() => void loadDashboard(selectedDate)}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-500 px-3 py-1 font-semibold text-zinc-950"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          </div>
        ) : null}

        {loading && !dashboard ? (
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="h-80 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
              <div className="h-80 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
            </div>
          </div>
        ) : dashboard ? (
          <>
            {activeTab === "today" ? (
              <div className="space-y-4">
                <ScoreCard
                  score={dashboard.score}
                  busy={busy}
                  onDeleteEvent={(eventId) =>
                    void mutate(
                      () => deleteHabitEvent(eventId),
                      "Removed event",
                    )
                  }
                />

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
                          ? "Exercise skipped"
                          : "Sets updated",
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
                  />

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
                  />
                </div>

                {/* Simple Discipline Habits & Penalties Bar */}
                <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-zinc-400">
                        <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                        Habits:
                      </span>
                      {habitRules.slice(0, 4).map((rule) => (
                        <button
                          key={rule.id}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              () =>
                                logHabitEvent(selectedDate, {
                                  rule_id: rule.id,
                                }),
                              rule.title,
                            )
                          }
                          className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs text-zinc-200 hover:border-emerald-500/40 hover:bg-emerald-500/10"
                        >
                          {rule.title}{" "}
                          <span className="font-mono text-emerald-400">
                            +{rule.points}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-zinc-400">
                        <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                        Penalties:
                      </span>
                      {penaltyRules.map((rule) => (
                        <button
                          key={rule.id}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (rule.points <= -100) {
                              setConfirmRelapse(rule);
                            } else {
                              void mutate(
                                () =>
                                  logHabitEvent(selectedDate, {
                                    rule_id: rule.id,
                                  }),
                                rule.title,
                              );
                            }
                          }}
                          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/20"
                        >
                          {rule.title}{" "}
                          <span className="font-mono font-semibold text-rose-300">
                            {rule.points}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            ) : null}

            {activeTab === "splits" ? (
              <SplitPlanner
                splits={dashboard.splits}
                selectedDateLabel={formatReadableDate(selectedDate)}
                onUpdateSplit={(weekday, payload) =>
                  mutate(
                    () => updateWeeklySplit(weekday, payload),
                    "Split saved",
                  )
                }
                onAddSplitExercise={(weekday, payload) =>
                  mutate(
                    () => addSplitExercise(weekday, payload),
                    "Exercise added",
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
                    "Loaded split",
                  );
                  setActiveTab("today");
                }}
              />
            ) : null}

            {activeTab === "progress" ? (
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

      {confirmRelapse ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[#0e1219] p-5">
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertOctagon className="h-5 w-5" />
              <h3 className="text-sm font-semibold text-zinc-100">
                Confirm {confirmRelapse.title}?
              </h3>
            </div>
            <p className="mt-2 text-xs text-zinc-400">
              This deducts{" "}
              <span className="font-mono font-semibold text-rose-400">
                {confirmRelapse.points} pts
              </span>{" "}
              from today&apos;s score.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRelapse(null)}
                className="rounded-xl border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const rule = confirmRelapse;
                  setConfirmRelapse(null);
                  void mutate(
                    () => logHabitEvent(selectedDate, { rule_id: rule.id }),
                    rule.title,
                  );
                }}
                className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-semibold text-zinc-950"
              >
                Confirm {confirmRelapse.points}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toasts.length > 0 ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs shadow-xl ${
                toast.delta >= 0
                  ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
                  : "border-rose-500/40 bg-rose-950/90 text-rose-100"
              }`}
            >
              <span className="font-mono font-bold tabular-nums">
                {toast.delta > 0 ? `+${toast.delta}` : toast.delta} pts
              </span>
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
