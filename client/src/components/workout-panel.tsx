"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Pencil,
  Plus,
  SkipForward,
  Trash2,
  X,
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
  onSaveSet: (
    exerciseId: number,
    setNumber: number,
    payload: {
      actual_reps: number;
      actual_weight_kg: number;
      completed: boolean;
    },
  ) => Promise<void>;
  onDeleteSet: (exerciseId: number, setNumber: number) => Promise<void>;
  defaultExpandSets?: boolean;
}

function parseDefaultReps(targetReps: string): number {
  const match = /\d+/.exec(targetReps);
  return match ? Number.parseInt(match[0], 10) : 10;
}

function SetLogRow({
  exercise,
  setNumber,
  onSaveSet,
  onDeleteSet,
}: {
  exercise: DailyExercise;
  setNumber: number;
  onSaveSet: WorkoutPanelProps["onSaveSet"];
  onDeleteSet: WorkoutPanelProps["onDeleteSet"];
}) {
  const existing = exercise.set_logs.find((s) => s.set_number === setNumber);
  const [reps, setReps] = useState<string>(
    existing
      ? String(existing.actual_reps)
      : String(parseDefaultReps(exercise.target_reps)),
  );
  const [weight, setWeight] = useState<string>(
    existing ? String(existing.actual_weight_kg) : String(exercise.weight_kg),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setReps(String(existing.actual_reps));
      setWeight(String(existing.actual_weight_kg));
    }
  }, [existing]);

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveSet(exercise.id, setNumber, {
        actual_reps: Math.max(0, Number.parseInt(reps, 10) || 0),
        actual_weight_kg: Math.max(0, Number.parseFloat(weight) || 0),
        completed: true,
      });
    } finally {
      setSaving(false);
    }
  }

  const isSaved = Boolean(existing?.completed);

  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
        isSaved
          ? "border-emerald-500/30 bg-emerald-500/10"
          : "border-zinc-800/90 bg-zinc-950/70"
      }`}
    >
      <span className="w-11 shrink-0 font-mono font-medium text-zinc-400">
        Set {setNumber}
      </span>
      <label className="flex items-center gap-1 text-[11px] text-zinc-400">
        <input
          type="number"
          min={0}
          max={500}
          value={reps}
          onChange={(e) => setReps(e.target.value)}
          aria-label={`Actual reps for ${exercise.name} set ${setNumber}`}
          className="w-14 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-1 text-center font-mono text-xs text-zinc-100 outline-none focus:border-sky-400"
        />
        <span>reps</span>
      </label>
      <label className="flex items-center gap-1 text-[11px] text-zinc-400">
        <input
          type="number"
          min={0}
          max={1000}
          step={0.5}
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          aria-label={`Actual weight kg for ${exercise.name} set ${setNumber}`}
          className="w-16 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-1 text-center font-mono text-xs text-zinc-100 outline-none focus:border-sky-400"
        />
        <span>kg</span>
      </label>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
            isSaved
              ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              : "bg-sky-500 text-zinc-950 hover:bg-sky-400"
          }`}
        >
          <Check className="h-3 w-3 stroke-[3]" />
          {isSaved ? "Saved" : "Save"}
        </button>
        {existing ? (
          <button
            type="button"
            aria-label={`Clear ${exercise.name} set ${setNumber}`}
            onClick={() => void onDeleteSet(exercise.id, setNumber)}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
          >
            <X className="h-3 w-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

const GYM_STATUS_OPTIONS: ReadonlyArray<{
  value: GymStatus;
  label: string;
  badge: string;
}> = [
  { value: "planned", label: "Planned", badge: "0" },
  { value: "attended", label: "Went", badge: "+25" },
  { value: "rest", label: "Rest", badge: "+25" },
  { value: "missed", label: "Missed", badge: "-50" },
];

export function WorkoutPanel({
  workout,
  splits,
  onUpdateWorkout,
  onUpdateExercise,
  onAddExercise,
  onDeleteExercise,
  onReorderExercises,
  onSaveSet,
  onDeleteSet,
  defaultExpandSets = false,
}: WorkoutPanelProps) {
  const [editMode, setEditMode] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedExIds, setExpandedExIds] = useState<Record<number, boolean>>(
    {},
  );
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
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800/80 bg-[#0e1219] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-sky-400" />
            {editMode ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (focusDraft.trim()) {
                    void onUpdateWorkout({ muscle_group: focusDraft.trim() });
                  }
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={focusDraft}
                  onChange={(e) => setFocusDraft(e.target.value)}
                  onBlur={() => {
                    if (
                      focusDraft.trim() &&
                      focusDraft.trim() !== workout.muscle_group
                    ) {
                      void onUpdateWorkout({ muscle_group: focusDraft.trim() });
                    }
                  }}
                  aria-label="Muscle group focus"
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-sm font-semibold text-zinc-100 outline-none focus:border-sky-400"
                />
              </form>
            ) : (
              <h2 className="text-base font-semibold text-zinc-100">
                {workout.muscle_group}
              </h2>
            )}
          </div>
          <p className="mt-0.5 font-mono text-xs text-zinc-500 tabular-nums">
            {workout.day_name} · {workout.completed_exercises}/
            {workout.exercises.length} done · {workout.completed_sets_total}/
            {workout.target_sets_total} sets
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Apply workout split for today"
            value=""
            onChange={(e) => {
              const val = Number.parseInt(e.target.value, 10);
              if (!Number.isNaN(val)) {
                void onUpdateWorkout({ apply_split_weekday: val });
              }
            }}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 outline-none focus:border-sky-400"
          >
            <option value="" disabled>
              Switch split...
            </option>
            {splits.map((split) => (
              <option key={split.weekday} value={split.weekday}>
                {split.day_name}: {split.muscle_group}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setEditMode((prev) => {
                if (prev) {
                  setShowAddForm(false);
                }
                return !prev;
              });
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              editMode
                ? "border-sky-400/50 bg-sky-500/15 text-sky-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Pencil className="h-3 w-3" />
            {editMode ? "Done" : "Edit"}
          </button>
        </div>
      </div>

      {/* Gym Attendance */}
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-1">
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
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                active
                  ? activeClass
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`hidden font-mono text-[10px] tabular-nums sm:inline ${
                  active ? "opacity-75" : "text-zinc-500"
                }`}
              >
                {opt.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Warm-Up Toggle */}
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
          workout.warmup_done
            ? "border-emerald-500/35 bg-emerald-500/10"
            : warmupWarning
              ? "border-rose-500/40 bg-rose-500/10"
              : "border-zinc-800/80 bg-zinc-900/40"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={() =>
              void onUpdateWorkout({ warmup_done: !workout.warmup_done })
            }
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
              workout.warmup_done
                ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                : "border-zinc-600 bg-zinc-950 text-transparent hover:border-emerald-400"
            }`}
            aria-label="Toggle warm-up completed"
          >
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              Warm-Up
            </div>
            {editMode ? (
              <input
                type="text"
                value={warmupDraft}
                onChange={(e) => setWarmupDraft(e.target.value)}
                onBlur={() => {
                  if (warmupDraft !== workout.warmup_notes) {
                    void onUpdateWorkout({ warmup_notes: warmupDraft });
                  }
                }}
                placeholder="Warm-up routine notes..."
                className="mt-1 w-full bg-transparent text-xs text-zinc-300 placeholder:text-zinc-500 focus:outline-none"
              />
            ) : workout.warmup_notes ? (
              <p className="truncate text-[11px] text-zinc-400">
                {workout.warmup_notes}
              </p>
            ) : null}
          </div>
        </div>

        <span
          className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
            workout.warmup_done
              ? "text-emerald-300"
              : warmupWarning
                ? "text-rose-300"
                : "text-zinc-500"
          }`}
        >
          {warmupWarning && !workout.warmup_done ? "-5" : "+15"}
        </span>
      </div>

      {/* Ordered Exercises */}
      <div className="space-y-2">
        {workout.exercises.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-xs text-zinc-500">
            No exercises planned yet.
          </div>
        ) : (
          workout.exercises.map((ex, index) => {
            const isCompleted = ex.status === "completed";
            const isSkipped = ex.status === "skipped";
            return (
              <div
                key={ex.id}
                className={`rounded-xl border px-3.5 py-3 transition-colors ${
                  isCompleted
                    ? "border-emerald-500/25 bg-emerald-500/6"
                    : isSkipped
                      ? "border-rose-500/25 bg-rose-500/6 opacity-80"
                      : "border-zinc-800/80 bg-zinc-900/35"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      {ex.position}.
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-medium ${
                          isSkipped
                            ? "text-zinc-400 line-through"
                            : "text-zinc-100"
                        }`}
                      >
                        {ex.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500 tabular-nums">
                        <span>
                          {ex.target_sets}×{ex.target_reps}
                        </span>
                        {editMode ? (
                          <span className="inline-flex items-center gap-1">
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
                            <span className="text-zinc-300">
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
                          </span>
                        ) : ex.weight_kg > 0 ? (
                          <span>{ex.weight_kg} kg</span>
                        ) : null}
                        {isSkipped ? (
                          <span className="text-rose-400">Skipped -5</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {editMode ? (
                      <>
                        <button
                          type="button"
                          aria-label={`Move ${ex.name} up`}
                          disabled={index === 0}
                          onClick={() => void handleMove(index, -1)}
                          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${ex.name} down`}
                          disabled={index === workout.exercises.length - 1}
                          onClick={() => void handleMove(index, 1)}
                          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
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
                          className="rounded-md p-1 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          {isSkipped ? (
                            <XCircle className="h-3.5 w-3.5 text-rose-400" />
                          ) : (
                            <SkipForward className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${ex.name}`}
                          onClick={() => void onDeleteExercise(ex.id)}
                          className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                {/* Set Pills */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {Array.from(
                    {
                      length: Math.max(
                        ex.target_sets,
                        ...ex.set_logs.map((s) => s.set_number),
                      ),
                    },
                    (_, idx) => idx + 1,
                  ).map((setNum) => {
                    const log = ex.set_logs.find(
                      (s) => s.set_number === setNum,
                    );
                    const done = log
                      ? log.completed
                      : ex.completed_sets >= setNum;
                    return (
                      <button
                        key={setNum}
                        type="button"
                        onClick={() => void handleSetClick(ex, setNum)}
                        title={
                          log
                            ? `Set ${setNum}: ${log.actual_reps} reps × ${log.actual_weight_kg} kg`
                            : `Toggle set ${setNum}`
                        }
                        className={`inline-flex h-7 min-w-10 items-center justify-center gap-1 rounded-lg border px-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                          done
                            ? "border-emerald-400/40 bg-emerald-500 text-zinc-950"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-sky-400/60 hover:text-zinc-200"
                        }`}
                      >
                        {done ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                        <span>S{setNum}</span>
                        {log && log.actual_reps > 0 ? (
                          <span className="text-[10px] opacity-80">
                            {log.actual_reps}
                            {log.actual_weight_kg > 0
                              ? `×${log.actual_weight_kg}`
                              : "r"}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                  {editMode ? (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateExercise(ex.id, {
                          target_sets: Math.min(20, ex.target_sets + 1),
                        })
                      }
                      className="inline-flex h-7 items-center rounded-lg border border-dashed border-zinc-700 px-2 text-[11px] text-zinc-400 hover:text-zinc-200"
                    >
                      + Set
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedExIds((prev) => ({
                        ...prev,
                        [ex.id]: !(prev[ex.id] ?? defaultExpandSets),
                      }))
                    }
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/60 px-2 py-1 text-xs font-medium text-zinc-300 hover:border-sky-400/50 hover:text-sky-300"
                  >
                    Log sets
                    {(expandedExIds[ex.id] ?? defaultExpandSets) ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdateExercise(ex.id, {
                        status: isCompleted ? "pending" : "completed",
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      isCompleted
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    }`}
                  >
                    {isCompleted ? "Done" : "Mark done"}
                  </button>
                </div>

                {/* Per-set Actual Reps & Weight Logger */}
                {(expandedExIds[ex.id] ?? defaultExpandSets) ? (
                  <div className="mt-3 space-y-1.5 border-t border-zinc-800/70 pt-3">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span>
                        Suggested: {ex.target_sets} sets × {ex.target_reps}
                        {ex.weight_kg > 0 ? ` @ ${ex.weight_kg} kg` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateExercise(ex.id, {
                            target_sets: Math.min(20, ex.target_sets + 1),
                          })
                        }
                        className="inline-flex items-center gap-0.5 text-sky-400 hover:text-sky-300"
                      >
                        <Plus className="h-3 w-3" />
                        Add set
                      </button>
                    </div>
                    {Array.from(
                      {
                        length: Math.max(
                          ex.target_sets,
                          ...ex.set_logs.map((s) => s.set_number),
                        ),
                      },
                      (_, idx) => idx + 1,
                    ).map((setNum) => (
                      <SetLogRow
                        key={`${ex.id}-${setNum}`}
                        exercise={ex}
                        setNumber={setNum}
                        onSaveSet={onSaveSet}
                        onDeleteSet={onDeleteSet}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {editMode || showAddForm ? (
        showAddForm ? (
          <form
            onSubmit={(e) => void handleCreateExercise(e)}
            className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="Exercise name"
              className="col-span-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={exTag}
              onChange={(e) => setExTag(e.target.value)}
              placeholder="Muscle"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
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
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={exReps}
              onChange={(e) => setExReps(e.target.value)}
              placeholder="8-12"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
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
        ) : (
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-800 py-2 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Exercise
          </button>
        )
      ) : null}
    </section>
  );
}
