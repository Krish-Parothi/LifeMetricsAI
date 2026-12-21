"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Dumbbell,
  Flame,
  Plus,
  SkipForward,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import type {
  DailyExercise,
  DailyWorkout,
  GymStatus,
  WeeklySplit,
} from "@/lib/types";

interface WorkoutPanelProps {
  workout: DailyWorkout;
  splits: WeeklySplit[];
  onUpdateWorkout: (payload: {
    muscle_group?: string;
    gym_status?: GymStatus;
    warmup_done?: boolean;
    warmup_notes?: string;
    apply_split_weekday?: number;
  }) => Promise<void>;
  onUpdateExercise: (
    exerciseId: number,
    payload: {
      completed_sets?: number;
      target_sets?: number;
      weight_kg?: number;
      target_reps?: string;
      status?: "pending" | "completed" | "skipped";
    },
  ) => Promise<void>;
  onAddExercise: (payload: {
    name: string;
    muscle_tag?: string;
    target_sets: number;
    target_reps: string;
    weight_kg: number;
  }) => Promise<void>;
  onDeleteExercise: (exerciseId: number) => Promise<void>;
  onReorderExercises: (exerciseIds: number[]) => Promise<void>;
}

const GYM_STATUS_OPTIONS: ReadonlyArray<{
  value: GymStatus;
  label: string;
  badge: string;
}> = [
  { value: "planned", label: "Planned", badge: "0" },
  { value: "attended", label: "Went to Gym", badge: "+25" },
  { value: "rest", label: "Rest Day", badge: "+25" },
  { value: "missed", label: "Missed Gym", badge: "-50" },
];

export function WorkoutPanel({
  workout,
  splits,
  onUpdateWorkout,
  onUpdateExercise,
  onAddExercise,
  onDeleteExercise,
  onReorderExercises,
}: WorkoutPanelProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingFocus, setEditingFocus] = useState(false);
  const [focusDraft, setFocusDraft] = useState(workout.muscle_group);
  const [warmupDraft, setWarmupDraft] = useState(workout.warmup_notes);

  const [exName, setExName] = useState("");
  const [exTag, setExTag] = useState("");
  const [exSets, setExSets] = useState(3);
  const [exReps, setExReps] = useState("8-12");
  const [exWeight, setExWeight] = useState(20);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setFocusDraft(workout.muscle_group);
    setWarmupDraft(workout.warmup_notes);
  }, [workout.muscle_group, workout.warmup_notes]);

  const startedLifting = workout.exercises.some(
    (ex) => ex.completed_sets > 0 || ex.status === "completed",
  );
  const warmupWarning = !workout.warmup_done && startedLifting;

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= workout.exercises.length) {
      return;
    }
    const ids = workout.exercises.map((ex) => ex.id);
    const currentId = ids[index];
    const swapId = ids[targetIndex];
    if (currentId === undefined || swapId === undefined) {
      return;
    }
    ids[index] = swapId;
    ids[targetIndex] = currentId;
    await onReorderExercises(ids);
  }

  async function handleSetClick(exercise: DailyExercise, setNumber: number) {
    const nextSets =
      exercise.completed_sets === setNumber ? setNumber - 1 : setNumber;
    await onUpdateExercise(exercise.id, {
      completed_sets: nextSets,
      status: nextSets >= exercise.target_sets ? "completed" : "pending",
    });
  }

  async function handleCreateExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!exName.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await onAddExercise({
        name: exName.trim(),
        muscle_tag: exTag.trim(),
        target_sets: exSets,
        target_reps: exReps.trim() || "8-12",
        weight_kg: exWeight,
      });
      setExName("");
      setExTag("");
      setExSets(3);
      setExReps("8-12");
      setExWeight(20);
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5 shadow-xl shadow-black/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300">
              <Dumbbell className="h-3.5 w-3.5" />
              {workout.day_name}
            </span>
            {editingFocus ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (focusDraft.trim()) {
                    void onUpdateWorkout({ muscle_group: focusDraft.trim() });
                  }
                  setEditingFocus(false);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={focusDraft}
                  onChange={(e) => setFocusDraft(e.target.value)}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-sm font-semibold text-zinc-100 outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-sky-500 px-2.5 py-1 text-xs font-medium text-zinc-950"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFocusDraft(workout.muscle_group);
                  setEditingFocus(true);
                }}
                className="text-left text-lg font-semibold text-zinc-100 underline-offset-4 hover:underline"
                title="Click to rename today's muscle focus"
              >
                {workout.muscle_group}
              </button>
            )}
          </div>
          <p className="font-mono text-xs text-zinc-400 tabular-nums">
            {workout.completed_exercises}/{workout.exercises.length} exercises ·{" "}
            {workout.completed_sets_total}/{workout.target_sets_total} sets
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-400">
          <span>Switch Split:</span>
          <select
            aria-label="Apply workout split for today"
            value=""
            onChange={(e) => {
              const val = Number.parseInt(e.target.value, 10);
              if (!Number.isNaN(val)) {
                void onUpdateWorkout({ apply_split_weekday: val });
              }
            }}
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-sky-400"
          >
            <option value="" disabled>
              Select muscle split...
            </option>
            {splits.map((split) => (
              <option key={split.weekday} value={split.weekday}>
                {split.day_name}: {split.muscle_group}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Gym Check-in Status */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-1 sm:grid-cols-4">
        {GYM_STATUS_OPTIONS.map((opt) => {
          const active = workout.gym_status === opt.value;
          const activeClass =
            opt.value === "missed"
              ? "bg-rose-500 text-zinc-950 font-semibold"
              : opt.value === "attended" || opt.value === "rest"
                ? "bg-emerald-500 text-zinc-950 font-semibold"
                : "bg-zinc-200 text-zinc-950 font-semibold";
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => void onUpdateWorkout({ gym_status: opt.value })}
              className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-all ${
                active
                  ? activeClass
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active
                    ? "opacity-80"
                    : opt.value === "missed"
                      ? "text-rose-400"
                      : opt.badge.startsWith("+")
                        ? "text-emerald-400"
                        : "text-zinc-500"
                }`}
              >
                {opt.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Step 1: Warm-Up Box */}
      <div
        className={`rounded-xl border p-3.5 transition-colors ${
          workout.warmup_done
            ? "border-emerald-500/35 bg-emerald-500/10"
            : warmupWarning
              ? "border-rose-500/40 bg-rose-500/10"
              : "border-zinc-800 bg-zinc-900/60"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                void onUpdateWorkout({ warmup_done: !workout.warmup_done })
              }
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-all ${
                workout.warmup_done
                  ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                  : "border-zinc-600 bg-zinc-950 text-transparent hover:border-emerald-400"
              }`}
              aria-label="Toggle warm-up completed"
            >
              <Check className="h-4 w-4 stroke-[3]" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-200">
                  Step 1 · Warm-Up First
                </span>
                <span
                  className={`font-mono text-xs font-semibold ${
                    workout.warmup_done
                      ? "text-emerald-300"
                      : warmupWarning
                        ? "text-rose-300"
                        : "text-zinc-400"
                  }`}
                >
                  {workout.warmup_done
                    ? "+15 pts"
                    : warmupWarning
                      ? "-5 pts (missed!)"
                      : "+15 pts"}
                </span>
              </div>
              <input
                type="text"
                value={warmupDraft}
                onChange={(e) => setWarmupDraft(e.target.value)}
                onBlur={() => {
                  if (warmupDraft !== workout.warmup_notes) {
                    void onUpdateWorkout({ warmup_notes: warmupDraft });
                  }
                }}
                placeholder="Add warm-up routine (e.g. 5 min cardio + band pull-aparts)..."
                className="mt-1 w-full bg-transparent text-xs text-zinc-300 placeholder:text-zinc-500 focus:outline-none sm:w-96"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Ordered Exercises & Sets */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Step 2 · Exercise Execution Order &amp; Sets
          </h3>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Exercise
          </button>
        </div>

        {showAddForm ? (
          <form
            onSubmit={(e) => void handleCreateExercise(e)}
            className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 p-3 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="Exercise name"
              className="col-span-2 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={exTag}
              onChange={(e) => setExTag(e.target.value)}
              placeholder="Muscle (Chest)"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={exSets}
              onChange={(e) =>
                setExSets(Number.parseInt(e.target.value, 10) || 1)
              }
              aria-label="Target sets"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={exReps}
              onChange={(e) => setExReps(e.target.value)}
              placeholder="8-12 reps"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0}
                step={2.5}
                value={exWeight}
                onChange={(e) =>
                  setExWeight(Number.parseFloat(e.target.value) || 0)
                }
                aria-label="Weight kg"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                disabled={submitting}
                className="shrink-0 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </form>
        ) : null}

        {workout.exercises.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-8 text-center text-xs text-zinc-500">
            No exercises scheduled for this day. Add an exercise or apply a
            split preset above.
          </div>
        ) : (
          <div className="space-y-2">
            {workout.exercises.map((ex, index) => {
              const isCompleted = ex.status === "completed";
              const isSkipped = ex.status === "skipped";
              return (
                <div
                  key={ex.id}
                  className={`rounded-xl border p-3 transition-all ${
                    isCompleted
                      ? "border-emerald-500/30 bg-emerald-500/8"
                      : isSkipped
                        ? "border-rose-500/30 bg-rose-500/8 opacity-85"
                        : "border-zinc-800 bg-zinc-900/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-zinc-300">
                        #{ex.position}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-medium ${
                              isSkipped
                                ? "line-through text-zinc-400"
                                : "text-zinc-100"
                            }`}
                          >
                            {ex.name}
                          </span>
                          {ex.muscle_tag ? (
                            <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                              {ex.muscle_tag}
                            </span>
                          ) : null}
                          {isSkipped ? (
                            <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                              Skipped -5 pts
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400 tabular-nums">
                          <span>
                            {ex.target_sets} sets × {ex.target_reps}
                          </span>
                          <span>·</span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Decrease weight for ${ex.name}`}
                              onClick={() =>
                                void onUpdateExercise(ex.id, {
                                  weight_kg: Math.max(0, ex.weight_kg - 2.5),
                                })
                              }
                              className="rounded bg-zinc-800 px-1 text-zinc-300 hover:bg-zinc-700"
                            >
                              -
                            </button>
                            <span className="text-zinc-200">
                              {ex.weight_kg} kg
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase weight for ${ex.name}`}
                              onClick={() =>
                                void onUpdateExercise(ex.id, {
                                  weight_kg: ex.weight_kg + 2.5,
                                })
                              }
                              className="rounded bg-zinc-800 px-1 text-zinc-300 hover:bg-zinc-700"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${ex.name} up`}
                        disabled={index === 0}
                        onClick={() => void handleMove(index, -1)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${ex.name} down`}
                        disabled={index === workout.exercises.length - 1}
                        onClick={() => void handleMove(index, 1)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Mark exercise skipped (-5 pts)"
                        onClick={() =>
                          void onUpdateExercise(ex.id, {
                            status: isSkipped ? "pending" : "skipped",
                          })
                        }
                        className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                          isSkipped
                            ? "bg-rose-500/20 text-rose-300"
                            : "text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                        }`}
                      >
                        {isSkipped ? (
                          <span className="inline-flex items-center gap-1">
                            <XCircle className="h-3 w-3" /> Undo Skip
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <SkipForward className="h-3 w-3" /> Skip
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${ex.name}`}
                        onClick={() => void onDeleteExercise(ex.id)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clickable Set Pills */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {Array.from(
                      { length: ex.target_sets },
                      (_, idx) => idx + 1,
                    ).map((setNum) => {
                      const done = ex.completed_sets >= setNum;
                      return (
                        <button
                          key={setNum}
                          type="button"
                          onClick={() => void handleSetClick(ex, setNum)}
                          className={`inline-flex h-7 min-w-12 items-center justify-center gap-1 rounded-lg border px-2 font-mono text-xs font-medium tabular-nums transition-all ${
                            done
                              ? "border-emerald-400/50 bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/20"
                              : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-sky-400 hover:text-sky-300"
                          }`}
                        >
                          {done ? (
                            <Check className="h-3 w-3 stroke-[3]" />
                          ) : null}
                          S{setNum}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateExercise(ex.id, {
                          target_sets: Math.min(20, ex.target_sets + 1),
                        })
                      }
                      className="inline-flex h-7 items-center rounded-lg border border-dashed border-zinc-700 px-2 text-[11px] text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
                    >
                      + Set
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateExercise(ex.id, {
                          status: isCompleted ? "pending" : "completed",
                        })
                      }
                      className={`ml-auto rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        isCompleted
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-zinc-800 text-zinc-200 hover:bg-emerald-500 hover:text-zinc-950"
                      }`}
                    >
                      {isCompleted ? "Completed" : "Finish All Sets"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
