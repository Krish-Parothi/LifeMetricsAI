"use client";

import { RefreshCw, ServerCrash } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type AppTab, HeaderBar } from "@/components/header-bar";
import { NutritionPanel } from "@/components/nutrition-panel";
import { ScheduleAgent } from "@/components/schedule-agent";
import { ScoreCard } from "@/components/score-card";
import { SplitPlanner } from "@/components/split-planner";
import { WorkoutPanel } from "@/components/workout-panel";
import {
  addDailyExercise,
  addMealEntry,
  addSplitExercise,
  deleteDailyExercise,
  deleteExerciseSet,
  deleteHabitEvent,
  deleteMealEntry,
  deleteSplitExercise,
  fetchDashboard,
  fetchWorkoutHistory,
  reorderDailyExercises,
  reorderSplitExercises,
  updateDailyExercise,
  updateDailyWorkout,
  updateNutritionTargets,
  updateSplitExercise,
  updateWeeklySplit,
  upsertExerciseSet,
} from "@/lib/api";
import { formatReadableDate, todayIsoDate } from "@/lib/dates";
import type { DashboardSummary, WorkoutHistoryItem } from "@/lib/types";

interface PointToast {
  id: number;
  delta: number;
  message: string;
}

export function LifeMetricsApp() {
  const [todayDate, setTodayDate] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [activeTab, setActiveTab] = useState<AppTab>("today");
  const [workoutView, setWorkoutView] = useState<"daily" | "plan">("daily");
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistoryItem[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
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

  const loadWorkoutHistory = useCallback(
    async (targetDate: string, signal?: AbortSignal) => {
      try {
        const res = await fetchWorkoutHistory(targetDate, 7, signal);
        setWorkoutHistory(res.data);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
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
    if (activeTab !== "splits" || !selectedDate) {
      return;
    }
    const controller = new AbortController();
    void loadWorkoutHistory(selectedDate, controller.signal);
    return () => controller.abort();
  }, [activeTab, selectedDate, loadWorkoutHistory]);

  async function mutate(
    action: () => Promise<unknown>,
    toastLabel?: string,
  ): Promise<void> {
    setBusy(true);
    try {
      await action();
      await loadDashboard(selectedDate, { toastLabel });
      if (activeTab === "splits") {
        await loadWorkoutHistory(selectedDate);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        selectedDate={selectedDate}
        todayDate={todayDate}
        onSelectDate={setSelectedDate}
        totalPoints={dashboard?.total_points ?? 0}
        gymStreak={dashboard?.gym_streak ?? 0}
        cleanStreak={dashboard?.clean_streak ?? 0}
        latencyMs={latencyMs}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#e7b4ae] bg-[#fdf0ee] p-4 text-xs text-[#8a2319]">
            <div className="flex items-center gap-3">
              <ServerCrash className="h-5 w-5 shrink-0 text-[#b42318]" />
              <div>
                <p className="font-bold">Backend Connection Issue</p>
                <p className="opacity-85">
                  {error} Start server with{" "}
                  <code className="rounded-md bg-white/70 px-1.5 py-0.5 font-mono">
                    uv --directory server run uvicorn server.app:app --reload
                  </code>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadDashboard(selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#b42318] px-4 py-1.5 font-semibold text-white hover:bg-[#912018]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : null}

        {loading && !dashboard ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-[28px] border border-[#dfd2c3] bg-[#efe6dc]/70" />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="h-80 animate-pulse rounded-[28px] border border-[#dfd2c3] bg-[#efe6dc]/70" />
              <div className="h-80 animate-pulse rounded-[28px] border border-[#dfd2c3] bg-[#efe6dc]/70" />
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

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <WorkoutPanel
                      key={dashboard.log_date}
                      workout={dashboard.workout}
                      splits={dashboard.splits}
                      variant="compact"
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
                      onSaveSet={(exerciseId, setNumber, payload) =>
                        mutate(
                          () =>
                            upsertExerciseSet(exerciseId, setNumber, payload),
                          `Saved Set ${setNumber}`,
                        )
                      }
                      onDeleteSet={(exerciseId, setNumber) =>
                        mutate(
                          () => deleteExerciseSet(exerciseId, setNumber),
                          `Cleared Set ${setNumber}`,
                        )
                      }
                    />
                  </div>

                  <div className="lg:col-span-6">
                    <NutritionPanel
                      nutrition={dashboard.nutrition}
                      variant="compact"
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
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-full border border-[#dfd2c3] bg-[#fdfaf6] p-1">
                    <button
                      type="button"
                      onClick={() => setWorkoutView("daily")}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                        workoutView === "daily"
                          ? "bg-[#432818] text-[#f9f5ef]"
                          : "text-[#6d5748] hover:text-[#2b1d14]"
                      }`}
                    >
                      Daily Log
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkoutView("plan")}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                        workoutView === "plan"
                          ? "bg-[#432818] text-[#f9f5ef]"
                          : "text-[#6d5748] hover:text-[#2b1d14]"
                      }`}
                    >
                      Weekly Plan
                    </button>
                  </div>
                  <p className="text-xs text-[#725d4e]">
                    {workoutView === "daily"
                      ? "Log your actual sets, reps, and weight for the day."
                      : "Set your suggested Monday–Sunday workout blueprint."}
                  </p>
                </div>

                {workoutView === "daily" ? (
                  <div className="space-y-5">
                    <WorkoutPanel
                      key={`tab-${dashboard.log_date}`}
                      workout={dashboard.workout}
                      splits={dashboard.splits}
                      defaultExpandSets={true}
                      variant="full"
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
                      onSaveSet={(exerciseId, setNumber, payload) =>
                        mutate(
                          () =>
                            upsertExerciseSet(exerciseId, setNumber, payload),
                          `Saved Set ${setNumber}`,
                        )
                      }
                      onDeleteSet={(exerciseId, setNumber) =>
                        mutate(
                          () => deleteExerciseSet(exerciseId, setNumber),
                          `Cleared Set ${setNumber}`,
                        )
                      }
                    />

                    {/* Recent Daily Workout History */}
                    <section className="rounded-[28px] border border-[#dfd2c3] bg-[#fdfaf6] p-6">
                      <h3 className="mb-3 text-sm font-bold text-[#2b1d14]">
                        Recent Daily Logs
                      </h3>
                      {workoutHistory.length === 0 ? (
                        <p className="text-xs text-[#7a6554]">
                          No workout logs recorded in the past 7 days yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {workoutHistory.map((item) => (
                            <button
                              key={item.log_date}
                              type="button"
                              onClick={() => {
                                setSelectedDate(item.log_date);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-xs transition-colors ${
                                item.log_date === selectedDate
                                  ? "border-[#432818] bg-[#efe6dc]"
                                  : "border-[#e4d9cc] bg-white hover:bg-[#f9f5ef]"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span className="font-mono text-[#725d4e] tabular-nums">
                                  {item.log_date}
                                </span>
                                <span className="font-bold text-[#2b1d14]">
                                  {item.muscle_group}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                                <span className="text-[#6d5748]">
                                  {item.completed_sets_total}/
                                  {item.target_sets_total} sets
                                </span>
                                <span className="font-semibold text-[#432818]">
                                  {Math.round(item.volume_kg)} kg vol
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-sans text-[10px] font-semibold capitalize ${
                                    item.gym_status === "attended" ||
                                    item.gym_status === "rest"
                                      ? "bg-[#eaf6e1] text-[#4d6b18]"
                                      : item.gym_status === "missed"
                                        ? "bg-[#fdf0ee] text-[#b42318]"
                                        : "bg-[#efe6dc] text-[#6d5748]"
                                  }`}
                                >
                                  {item.gym_status}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                ) : (
                  <SplitPlanner
                    key={`planner-${dashboard.workout.weekday}`}
                    splits={dashboard.splits}
                    selectedDateLabel={formatReadableDate(selectedDate)}
                    initialWeekday={dashboard.workout.weekday}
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
                      setWorkoutView("daily");
                    }}
                  />
                )}
              </div>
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
          </>
        ) : null}
      </main>

      {/* Point Delta Toasts */}
      {toasts.length > 0 ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-6 bottom-24 z-50 flex flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-2.5 rounded-full px-4 py-2.5 text-xs shadow-xl ${
                toast.delta >= 0
                  ? "bg-[#432818] text-[#f9f5ef]"
                  : "bg-[#b42318] text-white"
              }`}
            >
              <span className="font-mono font-bold tabular-nums">
                {toast.delta > 0 ? `+${toast.delta}` : toast.delta} pts
              </span>
              <span className="opacity-90">{toast.message}</span>
            </div>
          ))}
        </div>
      ) : null}

      <ScheduleAgent />
    </div>
  );
}
