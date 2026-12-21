"use client";

import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Check,
  Dumbbell,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { SplitExercise, WeeklySplit } from "@/lib/types";

interface SplitPlannerProps {
  splits: WeeklySplit[];
  selectedDateLabel: string;
  onUpdateSplit: (
    weekday: number,
    payload: {
      muscle_group?: string;
      is_rest_day?: boolean;
      warmup_plan?: string;
      notes?: string;
    },
  ) => Promise<void>;
  onAddSplitExercise: (
    weekday: number,
    payload: {
      name: string;
      muscle_tag?: string;
      target_sets: number;
      target_reps: string;
      target_weight_kg: number;
    },
  ) => Promise<void>;
  onUpdateSplitExercise: (
    exerciseId: number,
    payload: {
      target_sets?: number;
      target_reps?: string;
      target_weight_kg?: number;
    },
  ) => Promise<void>;
  onDeleteSplitExercise: (exerciseId: number) => Promise<void>;
  onReorderSplitExercises: (
    weekday: number,
    exerciseIds: number[],
  ) => Promise<void>;
  onApplyToSelectedDate: (weekday: number) => Promise<void>;
}

const MUSCLE_PRESETS = [
  "Chest & Triceps",
  "Back & Biceps",
  "Legs & Core",
  "Shoulders & Traps",
  "Push",
  "Pull",
  "Upper Body",
  "Active Recovery / Rest",
] as const;

export function SplitPlanner({
  splits,
  selectedDateLabel,
  onUpdateSplit,
  onAddSplitExercise,
  onUpdateSplitExercise,
  onDeleteSplitExercise,
  onReorderSplitExercises,
  onApplyToSelectedDate,
}: SplitPlannerProps) {
  const [activeWeekday, setActiveWeekday] = useState(0);
  const current = splits[activeWeekday] ?? splits[0];

  const [muscleDraft, setMuscleDraft] = useState(current?.muscle_group ?? "");
  const [warmupDraft, setWarmupDraft] = useState(current?.warmup_plan ?? "");
  const [notesDraft, setNotesDraft] = useState(current?.notes ?? "");
  const [savingMeta, setSavingMeta] = useState(false);

  const [exName, setExName] = useState("");
  const [exTag, setExTag] = useState("");
  const [exSets, setExSets] = useState(3);
  const [exReps, setExReps] = useState("8-12");
  const [exWeight, setExWeight] = useState(20);

  useEffect(() => {
    if (current) {
      setMuscleDraft(current.muscle_group);
      setWarmupDraft(current.warmup_plan);
      setNotesDraft(current.notes);
    }
  }, [current]);

  if (!current) {
    return null;
  }

  async function handleSaveDay(e: React.FormEvent) {
    e.preventDefault();
    if (!current || !muscleDraft.trim()) {
      return;
    }
    setSavingMeta(true);
    try {
      await onUpdateSplit(current.weekday, {
        muscle_group: muscleDraft.trim(),
        warmup_plan: warmupDraft.trim(),
        notes: notesDraft.trim(),
      });
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!current || !exName.trim()) {
      return;
    }
    await onAddSplitExercise(current.weekday, {
      name: exName.trim(),
      muscle_tag: exTag.trim(),
      target_sets: exSets,
      target_reps: exReps.trim() || "8-12",
      target_weight_kg: exWeight,
    });
    setExName("");
    setExTag("");
  }

  async function handleMoveTemplate(
    exercises: SplitExercise[],
    index: number,
    direction: -1 | 1,
  ) {
    if (!current) {
      return;
    }
    const target = index + direction;
    if (target < 0 || target >= exercises.length) {
      return;
    }
    const ids = exercises.map((ex) => ex.id);
    const a = ids[index];
    const b = ids[target];
    if (a === undefined || b === undefined) {
      return;
    }
    ids[index] = b;
    ids[target] = a;
    await onReorderSplitExercises(current.weekday, ids);
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* 7-Day Selector */}
      <aside className="space-y-2 lg:col-span-4">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4">
          <div className="mb-3 flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Weekly Split Schedule
            </h2>
          </div>
          <div className="space-y-1.5">
            {splits.map((split) => {
              const selected = split.weekday === current.weekday;
              return (
                <button
                  key={split.weekday}
                  type="button"
                  onClick={() => setActiveWeekday(split.weekday)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all ${
                    selected
                      ? "border-sky-400/50 bg-sky-500/12 text-zinc-100"
                      : "border-zinc-800/80 bg-zinc-900/40 text-zinc-300 hover:bg-zinc-900"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold">
                        {split.day_name}
                      </span>
                      {split.is_rest_day ? (
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          Rest
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {split.muscle_group}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {split.exercises.length} ex
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Active Weekday Configurator */}
      <section className="space-y-5 lg:col-span-8">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                {current.day_name} Blueprint
              </h2>
              <p className="text-xs text-zinc-400">
                Customize target muscles, warm-up plan, and exercise order.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onApplyToSelectedDate(current.weekday)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
            >
              <Zap className="h-3.5 w-3.5" />
              Load onto {selectedDateLabel}
            </button>
          </div>

          <form
            onSubmit={(e) => void handleSaveDay(e)}
            className="mt-4 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {MUSCLE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setMuscleDraft(preset);
                    void onUpdateSplit(current.weekday, {
                      muscle_group: preset,
                      is_rest_day: preset.toLowerCase().includes("rest"),
                    });
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                    muscleDraft === preset
                      ? "border-sky-400/50 bg-sky-500/15 text-sky-300"
                      : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-zinc-400">Muscle Focus</span>
                <input
                  type="text"
                  value={muscleDraft}
                  onChange={(e) => setMuscleDraft(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-sky-400"
                />
              </label>

              <div className="flex items-end justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2">
                <div>
                  <p className="text-xs font-medium text-zinc-200">
                    Scheduled Rest Day
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Counts as recovery (+25 pts)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateSplit(current.weekday, {
                      is_rest_day: !current.is_rest_day,
                    })
                  }
                  className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                    current.is_rest_day ? "bg-emerald-500" : "bg-zinc-700"
                  }`}
                  aria-label="Toggle rest day"
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white transition-transform ${
                      current.is_rest_day ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Warm-Up Routine</span>
              <input
                type="text"
                value={warmupDraft}
                onChange={(e) => setWarmupDraft(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-sky-400"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Session Notes</span>
              <input
                type="text"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-sky-400"
              />
            </label>

            <button
              type="submit"
              disabled={savingMeta}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Save {current.day_name} Plan
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Ordered Template Exercises ({current.exercises.length})
            </h3>
          </div>

          <div className="space-y-2">
            {current.exercises.map((ex, idx) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-zinc-300">
                    #{ex.position}
                  </span>
                  <div>
                    <p className="text-xs font-medium text-zinc-100">
                      {ex.name}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                      {ex.muscle_tag ? `${ex.muscle_tag} · ` : ""}
                      {ex.target_sets} sets × {ex.target_reps} ·{" "}
                      {ex.target_weight_kg} kg
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Increase sets for ${ex.name}`}
                    onClick={() =>
                      void onUpdateSplitExercise(ex.id, {
                        target_sets: Math.min(20, ex.target_sets + 1),
                      })
                    }
                    className="rounded-lg border border-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
                  >
                    +Set
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${ex.name} up`}
                    disabled={idx === 0}
                    onClick={() =>
                      void handleMoveTemplate(current.exercises, idx, -1)
                    }
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${ex.name} down`}
                    disabled={idx === current.exercises.length - 1}
                    onClick={() =>
                      void handleMoveTemplate(current.exercises, idx, 1)
                    }
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${ex.name}`}
                    onClick={() => void onDeleteSplitExercise(ex.id)}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleAddTemplate(e)}
            className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="New template exercise"
              className="col-span-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={exTag}
              onChange={(e) => setExTag(e.target.value)}
              placeholder="Muscle tag"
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
              aria-label="Template sets"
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
                aria-label="Template weight kg"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
