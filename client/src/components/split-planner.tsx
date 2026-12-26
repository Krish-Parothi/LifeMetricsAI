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
  initialWeekday?: number;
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
  initialWeekday = 0,
  onUpdateSplit,
  onAddSplitExercise,
  onUpdateSplitExercise,
  onDeleteSplitExercise,
  onReorderSplitExercises,
  onApplyToSelectedDate,
}: SplitPlannerProps) {
  const [activeWeekday, setActiveWeekday] = useState(initialWeekday);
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
      <aside className="lg:col-span-4">
        <div className="rounded-[28px] border border-[#dfd2c3] bg-[#efe6dc] p-5">
          <div className="mb-3 flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-[#432818]" />
            <h2 className="text-sm font-bold text-[#2b1d14]">Weekly Split</h2>
          </div>
          <div className="space-y-1.5">
            {splits.map((split) => {
              const selected = split.weekday === current.weekday;
              return (
                <button
                  key={split.weekday}
                  type="button"
                  onClick={() => setActiveWeekday(split.weekday)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                    selected
                      ? "border-[#432818] bg-[#432818] text-[#f9f5ef]"
                      : "border-[#dfd2c3] bg-[#fdfaf6]/80 text-[#2b1d14] hover:bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">
                        {split.day_name}
                      </span>
                      {split.is_rest_day ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            selected
                              ? "bg-white/15 text-[#dcecc9]"
                              : "bg-[#eaf6e1] text-[#4d6b18]"
                          }`}
                        >
                          Rest
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`mt-0.5 text-xs ${
                        selected ? "text-[#d9cab8]" : "text-[#725d4e]"
                      }`}
                    >
                      {split.muscle_group}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      selected ? "text-[#d9cab8]" : "text-[#9c8776]"
                    }`}
                  >
                    {split.exercises.length} ex
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Active Weekday Blueprint */}
      <section className="space-y-5 lg:col-span-8">
        <div className="rounded-[28px] border border-[#dfd2c3] bg-[#fdfaf6] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#2b1d14]">
                {current.day_name} Blueprint
              </h2>
              <p className="text-xs text-[#725d4e]">
                Customize target muscles, warm-up plan, and exercise order.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onApplyToSelectedDate(current.weekday)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4d6b18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a5211]"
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
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    muscleDraft === preset
                      ? "bg-[#432818] text-[#f9f5ef]"
                      : "border border-[#dfd2c3] bg-white text-[#6d5748] hover:border-[#432818]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium text-[#6d5748]">
                <span>Muscle Focus</span>
                <input
                  type="text"
                  value={muscleDraft}
                  onChange={(e) => setMuscleDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18]"
                />
              </label>

              <div className="flex items-center justify-between rounded-xl border border-[#dfd2c3] bg-white px-3.5 py-2">
                <div>
                  <p className="text-xs font-semibold text-[#2b1d14]">
                    Rest Day
                  </p>
                  <p className="text-[11px] text-[#7a6554]">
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
                  aria-label="Toggle rest day"
                  className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                    current.is_rest_day ? "bg-[#4d6b18]" : "bg-[#d5c6b4]"
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      current.is_rest_day ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            <label className="block space-y-1 text-xs font-medium text-[#6d5748]">
              <span>Warm-Up Routine</span>
              <input
                type="text"
                value={warmupDraft}
                onChange={(e) => setWarmupDraft(e.target.value)}
                className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18]"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-[#6d5748]">
              <span>Notes</span>
              <input
                type="text"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18]"
              />
            </label>

            <button
              type="submit"
              disabled={savingMeta}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#432818] px-4 py-2 text-xs font-semibold text-[#f9f5ef] hover:bg-[#2b1a10] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Save {current.day_name} Plan
            </button>
          </form>
        </div>

        <div className="rounded-[28px] border border-[#dfd2c3] bg-[#fdfaf6] p-6">
          <div className="mb-3 flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-[#4d6b18]" />
            <h3 className="text-sm font-bold text-[#2b1d14]">
              Suggested Exercise Order ({current.exercises.length})
            </h3>
          </div>

          <div className="space-y-2">
            {current.exercises.map((ex, idx) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e4d9cc] bg-white px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#efe6dc] font-mono text-xs font-bold text-[#432818]">
                    {String(ex.position).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#2b1d14]">
                      {ex.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#725d4e] tabular-nums">
                      {ex.muscle_tag ? `${ex.muscle_tag} · ` : ""}
                      {ex.target_sets} sets × {ex.target_reps} ·{" "}
                      {ex.target_weight_kg} kg
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Decrease sets for ${ex.name}`}
                    disabled={ex.target_sets <= 1}
                    onClick={() =>
                      void onUpdateSplitExercise(ex.id, {
                        target_sets: Math.max(1, ex.target_sets - 1),
                      })
                    }
                    className="rounded-full border border-[#dfd2c3] px-2.5 py-1 text-[11px] font-semibold text-[#432818] hover:bg-[#efe6dc] disabled:opacity-30"
                  >
                    -Set
                  </button>
                  <button
                    type="button"
                    aria-label={`Increase sets for ${ex.name}`}
                    disabled={ex.target_sets >= 20}
                    onClick={() =>
                      void onUpdateSplitExercise(ex.id, {
                        target_sets: Math.min(20, ex.target_sets + 1),
                      })
                    }
                    className="rounded-full border border-[#dfd2c3] px-2.5 py-1 text-[11px] font-semibold text-[#432818] hover:bg-[#efe6dc] disabled:opacity-30"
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
                    className="rounded-full p-1.5 text-[#6d5748] hover:bg-[#efe6dc] disabled:opacity-30"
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
                    className="rounded-full p-1.5 text-[#6d5748] hover:bg-[#efe6dc] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${ex.name}`}
                    onClick={() => void onDeleteSplitExercise(ex.id)}
                    className="rounded-full p-1.5 text-[#9c8776] hover:bg-[#fdf0ee] hover:text-[#b42318]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleAddTemplate(e)}
            className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-[#e4d9cc] bg-[#f9f5ef] p-3.5 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="New exercise"
              className="col-span-2 rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18]"
            />
            <input
              type="text"
              value={exTag}
              onChange={(e) => setExTag(e.target.value)}
              placeholder="Muscle tag"
              className="rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18]"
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
              className="rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
            />
            <input
              type="text"
              value={exReps}
              onChange={(e) => setExReps(e.target.value)}
              placeholder="8-12"
              className="rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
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
                className="w-full rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-2 font-mono text-xs text-[#2b1d14]"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#4d6b18] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3a5211]"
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
