"use client";

import {
  Check,
  Dumbbell,
  Flame,
  Plus,
  SkipForward,
  Trash2,
} from "lucide-react";
import { useState } from "react";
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
}

const GYM_STATUS_OPTIONS: ReadonlyArray<{
  value: GymStatus;
  label: string;
}> = [
  { value: "planned", label: "Planned" },
  { value: "attended", label: "Went (+25)" },
  { value: "rest", label: "Rest (+25)" },
  { value: "missed", label: "Missed (-50)" },
];

export function WorkoutPanel({
  workout,
  splits,
  onUpdateWorkout,
  onUpdateExercise,
  onAddExercise,
  onDeleteExercise,
}: WorkoutPanelProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [exName, setExName] = useState("");
  const [exSets, setExSets] = useState(3);
  const [exReps, setExReps] = useState("8-12");

  async function handleSetClick(exercise: DailyExercise, setNumber: number) {
    const nextSets =
      exercise.completed_sets === setNumber ? setNumber - 1 : setNumber;
    await onUpdateExercise(exercise.id, {
      completed_sets: nextSets,
      status: nextSets >= exercise.target_sets ? "completed" : "pending",
    });
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!exName.trim()) {
      return;
    }
    await onAddExercise({
      name: exName.trim(),
      target_sets: exSets,
      target_reps: exReps.trim() || "8-12",
      weight_kg: 0,
    });
    setExName("");
    setShowAdd(false);
  }

  return (
    <section className="flex flex-col gap-3.5 rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4 shadow-lg shadow-black/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            {workout.day_name} · {workout.muscle_group}
          </h2>
        </div>

        <select
          aria-label="Change today's workout split"
          value=""
          onChange={(e) => {
            const val = Number.parseInt(e.target.value, 10);
            if (!Number.isNaN(val)) {
              void onUpdateWorkout({ apply_split_weekday: val });
            }
          }}
          className="rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 outline-none focus:border-sky-400"
        >
          <option value="" disabled>
            Change muscle...
          </option>
          {splits.map((s) => (
            <option key={s.weekday} value={s.weekday}>
              {s.muscle_group} ({s.day_name})
            </option>
          ))}
        </select>
      </div>

      {/* Gym Attendance */}
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-1">
        {GYM_STATUS_OPTIONS.map((opt) => {
          const active = workout.gym_status === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => void onUpdateWorkout({ gym_status: opt.value })}
              className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? opt.value === "missed"
                    ? "bg-rose-500 text-zinc-950"
                    : opt.value === "attended" || opt.value === "rest"
                      ? "bg-emerald-500 text-zinc-950"
                      : "bg-zinc-200 text-zinc-950"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Warm-Up Toggle */}
      <button
        type="button"
        onClick={() =>
          void onUpdateWorkout({ warmup_done: !workout.warmup_done })
        }
        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
          workout.warmup_done
            ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-200"
            : "border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-md border ${
              workout.warmup_done
                ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                : "border-zinc-600 bg-zinc-950 text-transparent"
            }`}
          >
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 font-medium">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              Warm-Up Done
            </span>
            {workout.warmup_notes ? (
              <p className="text-[11px] text-zinc-400">
                {workout.warmup_notes}
              </p>
            ) : null}
          </div>
        </div>
        <span className="font-mono font-semibold text-emerald-400">+15</span>
      </button>

      {/* Exercise List */}
      <div className="space-y-2">
        {workout.exercises.map((ex) => {
          const isSkipped = ex.status === "skipped";
          return (
            <div
              key={ex.id}
              className={`rounded-xl border p-3 ${
                ex.status === "completed"
                  ? "border-emerald-500/30 bg-emerald-500/8"
                  : isSkipped
                    ? "border-rose-500/30 bg-rose-500/8 opacity-80"
                    : "border-zinc-800 bg-zinc-900/45"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-medium ${
                      isSkipped ? "line-through text-zinc-400" : "text-zinc-100"
                    }`}
                  >
                    {ex.position}. {ex.name}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    {ex.target_sets} sets × {ex.target_reps}
                    {ex.weight_kg > 0 ? ` · ${ex.weight_kg} kg` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdateExercise(ex.id, {
                        status: isSkipped ? "pending" : "skipped",
                      })
                    }
                    className={`rounded-lg px-2 py-1 text-[11px] ${
                      isSkipped
                        ? "bg-rose-500/20 text-rose-300"
                        : "text-zinc-400 hover:bg-zinc-800 hover:text-rose-300"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <SkipForward className="h-3 w-3" />
                      {isSkipped ? "Undo" : "Skip -5"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${ex.name}`}
                    onClick={() => void onDeleteExercise(ex.id)}
                    className="rounded-lg p-1 text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {Array.from({ length: ex.target_sets }, (_, i) => i + 1).map(
                  (setNum) => {
                    const done = ex.completed_sets >= setNum;
                    return (
                      <button
                        key={setNum}
                        type="button"
                        onClick={() => void handleSetClick(ex, setNum)}
                        className={`inline-flex h-7 min-w-11 items-center justify-center gap-1 rounded-lg border px-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                          done
                            ? "border-emerald-400/50 bg-emerald-500 text-zinc-950"
                            : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-sky-400"
                        }`}
                      >
                        {done ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                        S{setNum}
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showAdd ? (
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="flex flex-wrap gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5"
        >
          <input
            type="text"
            required
            value={exName}
            onChange={(e) => setExName(e.target.value)}
            placeholder="Exercise name"
            className="min-w-36 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
          />
          <input
            type="number"
            min={1}
            max={20}
            value={exSets}
            onChange={(e) =>
              setExSets(Number.parseInt(e.target.value, 10) || 1)
            }
            aria-label="Sets"
            className="w-14 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
          />
          <input
            type="text"
            value={exReps}
            onChange={(e) => setExReps(e.target.value)}
            placeholder="8-12"
            className="w-16 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
          >
            Add
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-800 py-2 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Exercise
        </button>
      )}
    </section>
  );
}
