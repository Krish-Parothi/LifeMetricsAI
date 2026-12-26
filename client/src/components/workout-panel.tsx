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
      is_drop_set?: boolean;
      drops?: Array<{ actual_reps: number; actual_weight_kg: number }>;
    },
  ) => Promise<void>;
  onDeleteSet: (exerciseId: number, setNumber: number) => Promise<void>;
  defaultExpandSets?: boolean;
  variant?: "full" | "compact";
}

interface DropDraft {
  id: number;
  reps: string;
  weight: string;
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

function parseDefaultReps(targetReps: string): number {
  const match = /\d+/.exec(targetReps);
  return match ? Number.parseInt(match[0], 10) : 10;
}

function SetLogRow({
  exercise,
  setNumber,
  canRemoveSet,
  onSaveSet,
  onRemoveSet,
}: {
  exercise: DailyExercise;
  setNumber: number;
  canRemoveSet: boolean;
  onSaveSet: WorkoutPanelProps["onSaveSet"];
  onRemoveSet: () => Promise<void>;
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
  const [isDropSet, setIsDropSet] = useState<boolean>(
    Boolean(existing?.is_drop_set),
  );
  const [drops, setDrops] = useState<DropDraft[]>(() =>
    (existing?.drops ?? []).map((d, idx) => ({
      id: d.id ?? idx + 1,
      reps: String(d.actual_reps),
      weight: String(d.actual_weight_kg),
    })),
  );
  const [nextDropId, setNextDropId] = useState<number>(
    (existing?.drops.length ?? 0) + 100,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setReps(String(existing.actual_reps));
      setWeight(String(existing.actual_weight_kg));
      setIsDropSet(Boolean(existing.is_drop_set));
      setDrops(
        (existing.drops ?? []).map((d, idx) => ({
          id: d.id ?? idx + 1,
          reps: String(d.actual_reps),
          weight: String(d.actual_weight_kg),
        })),
      );
    }
  }, [existing]);

  function makeNextDrop(currentDrops: DropDraft[]): DropDraft {
    const prev = currentDrops.at(-1);
    const baseWeight = Number.parseFloat(prev ? prev.weight : weight) || 0;
    const baseReps = Number.parseInt(prev ? prev.reps : reps, 10) || 10;
    const id = nextDropId;
    setNextDropId((val) => val + 1);
    return {
      id,
      reps: String(baseReps + 2),
      weight: String(Math.max(0, baseWeight - 5)),
    };
  }

  function handleToggleDropSet() {
    const next = !isDropSet;
    setIsDropSet(next);
    if (next && drops.length === 0) {
      setDrops([makeNextDrop([])]);
    }
  }

  function handleAddDropEntry() {
    setDrops((prev) => [...prev, makeNextDrop(prev)]);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveSet(exercise.id, setNumber, {
        actual_reps: Math.max(0, Number.parseInt(reps, 10) || 0),
        actual_weight_kg: Math.max(0, Number.parseFloat(weight) || 0),
        completed: true,
        is_drop_set: isDropSet,
        drops: isDropSet
          ? drops.map((d) => ({
              actual_reps: Math.max(0, Number.parseInt(d.reps, 10) || 0),
              actual_weight_kg: Math.max(0, Number.parseFloat(d.weight) || 0),
            }))
          : [],
      });
    } finally {
      setSaving(false);
    }
  }

  const isSaved = Boolean(existing?.completed);

  return (
    <div
      className={`group space-y-2 rounded-2xl border px-3.5 py-2 text-xs ${
        isSaved
          ? isDropSet
            ? "border-[#dfbe9b] bg-[#fbf2e6]"
            : "border-[#c7dfb4] bg-[#eaf6e1]"
          : isDropSet
            ? "border-[#e3c8aa] bg-[#fcf6ef]"
            : "border-[#e4d9cc] bg-[#f9f5ef]"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="w-12 shrink-0 font-mono font-semibold text-[#432818]">
          Set {setNumber}
        </span>
        <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#6d5748]">
          <input
            type="number"
            min={0}
            max={500}
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            aria-label={`Actual reps for ${exercise.name} set ${setNumber}`}
            className="w-14 rounded-xl border border-[#d5c6b4] bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-[#2b1d14] outline-none focus:border-[#4d6b18]"
          />
          <span>reps</span>
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#6d5748]">
          <input
            type="number"
            min={0}
            max={1000}
            step={0.5}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            aria-label={`Actual weight kg for ${exercise.name} set ${setNumber}`}
            className="w-16 rounded-xl border border-[#d5c6b4] bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-[#2b1d14] outline-none focus:border-[#4d6b18]"
          />
          <span>kg</span>
        </label>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleDropSet}
            aria-pressed={isDropSet}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              isDropSet
                ? "border-[#9c5221] bg-[#9c5221] text-white"
                : "border-[#d5c6b4] bg-white text-[#6d5748] hover:border-[#9c5221] hover:text-[#9c5221]"
            }`}
          >
            {isDropSet ? "Drop ↓" : "Drop"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
              isSaved
                ? "bg-[#4d6b18] text-white hover:bg-[#3a5211]"
                : "bg-[#432818] text-[#f9f5ef] hover:bg-[#2b1a10]"
            }`}
          >
            <Check className="h-3 w-3 stroke-[3]" />
            {isSaved ? "Saved" : "Save"}
          </button>
          {canRemoveSet || existing ? (
            <button
              type="button"
              aria-label={`Delete ${exercise.name} set ${setNumber}`}
              title="Delete set"
              onClick={() => void onRemoveSet()}
              className="rounded-full p-1.5 text-[#9c8776] opacity-0 transition-all hover:bg-[#fdf0ee] hover:text-[#b42318] focus:opacity-100 group-hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Reduced-Weight Drop Entries */}
      {isDropSet ? (
        <div className="space-y-1.5 border-t border-[#e7d4be] pt-2 pl-3 sm:pl-14">
          {drops.map((drop, idx) => (
            <div
              key={drop.id}
              className="flex flex-wrap items-center gap-2 text-[11px]"
            >
              <span className="w-12 shrink-0 font-mono font-semibold text-[#9c5221]">
                Drop {idx + 1}
              </span>
              <label className="flex items-center gap-1 text-[#6d5748]">
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={drop.reps}
                  onChange={(e) =>
                    setDrops((prev) =>
                      prev.map((item) =>
                        item.id === drop.id
                          ? { ...item, reps: e.target.value }
                          : item,
                      ),
                    )
                  }
                  aria-label={`Drop ${idx + 1} reps for ${exercise.name} set ${setNumber}`}
                  className="w-14 rounded-lg border border-[#e3c8aa] bg-white px-2 py-0.5 text-center font-mono text-xs font-semibold text-[#2b1d14] outline-none focus:border-[#9c5221]"
                />
                <span>reps</span>
              </label>
              <label className="flex items-center gap-1 text-[#6d5748]">
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={0.5}
                  value={drop.weight}
                  onChange={(e) =>
                    setDrops((prev) =>
                      prev.map((item) =>
                        item.id === drop.id
                          ? { ...item, weight: e.target.value }
                          : item,
                      ),
                    )
                  }
                  aria-label={`Drop ${idx + 1} weight kg for ${exercise.name} set ${setNumber}`}
                  className="w-16 rounded-lg border border-[#e3c8aa] bg-white px-2 py-0.5 text-center font-mono text-xs font-semibold text-[#2b1d14] outline-none focus:border-[#9c5221]"
                />
                <span>kg</span>
              </label>
              <button
                type="button"
                aria-label={`Remove drop ${idx + 1}`}
                onClick={() =>
                  setDrops((prev) => prev.filter((item) => item.id !== drop.id))
                }
                className="rounded-full p-1 text-[#a5866b] hover:bg-[#fdf0ee] hover:text-[#b42318]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={handleAddDropEntry}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#d4ae86] bg-white/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#9c5221] hover:bg-white"
          >
            <Plus className="h-3 w-3" />
            Weight drop
          </button>
        </div>
      ) : null}
    </div>
  );
}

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
  variant = "full",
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
  const totalVolumeKg = Math.round(
    workout.exercises.reduce(
      (sum, ex) =>
        sum +
        ex.set_logs
          .filter((s) => s.completed)
          .reduce(
            (acc, s) =>
              acc +
              s.actual_reps * s.actual_weight_kg +
              (s.is_drop_set
                ? s.drops.reduce(
                    (dAcc, d) => dAcc + d.actual_reps * d.actual_weight_kg,
                    0,
                  )
                : 0),
            0,
          ),
      0,
    ),
  );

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
    <div className="space-y-5">
      {/* 2-Card Editorial Split Hero (inspired by Image 2) */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          variant === "full" ? "lg:grid-cols-12" : ""
        }`}
      >
        {/* Cream Session Card */}
        <section
          className={`relative overflow-hidden rounded-[28px] border border-[#dfd2c3] bg-[#efe6dc] p-6 ${
            variant === "full" ? "lg:col-span-7" : ""
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 420 220"
            fill="none"
            className="pointer-events-none absolute -top-6 right-0 h-56 w-auto opacity-30"
          >
            <path
              d="M20 200 C 120 10, 220 230, 320 70 C 370 -10, 410 120, 440 40"
              stroke="#432818"
              strokeWidth="1.2"
            />
          </svg>

          <div className="relative space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c9b9a6] bg-[#fdfaf6]/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#6d5748]">
                <Dumbbell className="h-3 w-3" />
                {workout.day_name} Session
              </span>
              {variant === "compact" ? (
                <button
                  type="button"
                  onClick={() => setEditMode((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#c9b9a6] bg-[#fdfaf6]/80 px-3 py-1 text-[11px] font-semibold text-[#432818] hover:bg-white"
                >
                  <Pencil className="h-3 w-3" />
                  {editMode ? "Done" : "Edit"}
                </button>
              ) : null}
            </div>

            {editMode ? (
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
                className="w-full max-w-sm rounded-2xl border border-[#cbb9a4] bg-white px-3.5 py-2 text-xl font-bold text-[#2b1d14] outline-none focus:border-[#4d6b18]"
              />
            ) : (
              <h2
                className={`${
                  variant === "full" ? "text-3xl sm:text-4xl" : "text-2xl"
                } font-bold tracking-tight text-[#2b1d14]`}
              >
                {workout.muscle_group}
              </h2>
            )}

            {/* Gym Status Pills */}
            <div className="flex flex-wrap gap-1.5">
              {GYM_STATUS_OPTIONS.map((opt) => {
                const active = workout.gym_status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      void onUpdateWorkout({ gym_status: opt.value })
                    }
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? opt.value === "missed"
                          ? "bg-[#b42318] text-white"
                          : opt.value === "attended" || opt.value === "rest"
                            ? "bg-[#4d6b18] text-white"
                            : "bg-[#432818] text-[#f9f5ef]"
                        : "border border-[#cbb9a4] bg-[#fdfaf6]/70 text-[#432818] hover:bg-white"
                    }`}
                  >
                    {opt.label}{" "}
                    <span className="font-mono text-[10px] opacity-80">
                      {opt.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Warm-Up Pill Toggle */}
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                workout.warmup_done
                  ? "border-[#c7dfb4] bg-[#eaf6e1]"
                  : warmupWarning
                    ? "border-[#e7b4ae] bg-[#fdf0ee]"
                    : "border-[#dfd2c3] bg-[#fdfaf6]/80"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateWorkout({ warmup_done: !workout.warmup_done })
                  }
                  aria-label="Toggle warm-up completed"
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    workout.warmup_done
                      ? "border-[#4d6b18] bg-[#4d6b18] text-white"
                      : "border-[#bcae9d] bg-white text-transparent hover:border-[#4d6b18]"
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </button>
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2b1d14]">
                    <Flame className="h-3.5 w-3.5 text-[#a15c1b]" />
                    Warm-Up First
                  </span>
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
                      className="mt-0.5 w-full bg-transparent text-xs text-[#6d5748] outline-none"
                    />
                  ) : workout.warmup_notes ? (
                    <p className="truncate text-[11px] text-[#6d5748]">
                      {workout.warmup_notes}
                    </p>
                  ) : null}
                </div>
              </div>
              <span
                className={`shrink-0 font-mono text-xs font-bold ${
                  workout.warmup_done
                    ? "text-[#4d6b18]"
                    : warmupWarning
                      ? "text-[#b42318]"
                      : "text-[#7a6554]"
                }`}
              >
                {warmupWarning && !workout.warmup_done ? "-5" : "+15"}
              </span>
            </div>
          </div>
        </section>

        {/* Rich Espresso Summary Card (inspired by right card in Image 2) */}
        {variant === "full" ? (
          <section className="flex flex-col justify-between gap-5 rounded-[28px] bg-[#432818] p-6 text-[#f9f5ef] shadow-sm lg:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-widest text-[#d9cab8]">
                  Live Progress
                </p>
                <p className="mt-1 font-mono text-4xl font-bold tabular-nums">
                  {workout.completed_sets_total}
                  <span className="text-lg font-normal text-[#c8b6a2]">
                    /{workout.target_sets_total} sets
                  </span>
                </p>
              </div>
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
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f9f5ef] px-3.5 py-1.5 text-xs font-semibold text-[#2b1d14] hover:bg-white"
              >
                <Pencil className="h-3 w-3" />
                {editMode ? "Done" : "Edit"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/15 bg-white/8 px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[#d9cab8]">
                  Exercises
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {workout.completed_exercises}/{workout.exercises.length}
                </p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/8 px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[#d9cab8]">
                  Total Volume
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {totalVolumeKg}{" "}
                  <span className="text-xs font-normal text-[#c8b6a2]">kg</span>
                </p>
              </div>
            </div>

            <select
              aria-label="Apply workout split for today"
              value=""
              onChange={(e) => {
                const val = Number.parseInt(e.target.value, 10);
                if (!Number.isNaN(val)) {
                  void onUpdateWorkout({ apply_split_weekday: val });
                }
              }}
              className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-[#f9f5ef] outline-none focus:border-white/50"
            >
              <option value="" disabled className="text-[#2b1d14]">
                Switch muscle split...
              </option>
              {splits.map((split) => (
                <option
                  key={split.weekday}
                  value={split.weekday}
                  className="text-[#2b1d14]"
                >
                  {split.day_name}: {split.muscle_group}
                </option>
              ))}
            </select>
          </section>
        ) : null}
      </div>

      {/* Exercise Cards */}
      <div className="space-y-3">
        {workout.exercises.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#d5c6b4] bg-[#fdfaf6]/60 px-4 py-8 text-center text-xs text-[#7a6554]">
            No exercises planned yet. Click Edit to add an exercise.
          </div>
        ) : (
          workout.exercises.map((ex, index) => {
            const isCompleted = ex.status === "completed";
            const isSkipped = ex.status === "skipped";
            const isExpanded = expandedExIds[ex.id] ?? defaultExpandSets;
            const totalSetsToShow = Math.max(
              ex.target_sets,
              ...ex.set_logs.map((s) => s.set_number),
            );
            return (
              <div
                key={ex.id}
                className={`rounded-[24px] border p-4 transition-colors ${
                  isCompleted
                    ? "border-[#c7dfb4] bg-[#f1f9eb]"
                    : isSkipped
                      ? "border-[#e7b4ae] bg-[#fdf0ee] opacity-85"
                      : "border-[#dfd2c3] bg-[#fdfaf6]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums ${
                        isCompleted
                          ? "bg-[#4d6b18] text-white"
                          : "bg-[#efe6dc] text-[#432818]"
                      }`}
                    >
                      {String(ex.position).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-bold ${
                          isSkipped
                            ? "text-[#8a2319] line-through"
                            : "text-[#2b1d14]"
                        }`}
                      >
                        {ex.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#725d4e] tabular-nums">
                        <span>
                          Suggested: {ex.target_sets}×{ex.target_reps}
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
                              className="rounded-full bg-[#efe6dc] px-1.5 text-[#432818] hover:bg-[#e1d4c5]"
                            >
                              -
                            </button>
                            <span className="font-semibold text-[#2b1d14]">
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
                              className="rounded-full bg-[#efe6dc] px-1.5 text-[#432818] hover:bg-[#e1d4c5]"
                            >
                              +
                            </button>
                          </span>
                        ) : ex.weight_kg > 0 ? (
                          <span>· {ex.weight_kg} kg</span>
                        ) : null}
                        {isSkipped ? (
                          <span className="font-semibold text-[#b42318]">
                            Skipped -5
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {editMode ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${ex.name} up`}
                        disabled={index === 0}
                        onClick={() => void handleMove(index, -1)}
                        className="rounded-full p-1.5 text-[#6d5748] hover:bg-[#efe6dc] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${ex.name} down`}
                        disabled={index === workout.exercises.length - 1}
                        onClick={() => void handleMove(index, 1)}
                        className="rounded-full p-1.5 text-[#6d5748] hover:bg-[#efe6dc] disabled:opacity-30"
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
                        className="rounded-full p-1.5 text-[#6d5748] hover:bg-[#fdf0ee] hover:text-[#b42318]"
                      >
                        {isSkipped ? (
                          <XCircle className="h-3.5 w-3.5 text-[#b42318]" />
                        ) : (
                          <SkipForward className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${ex.name}`}
                        onClick={() => void onDeleteExercise(ex.id)}
                        className="rounded-full p-1.5 text-[#9c8776] hover:bg-[#fdf0ee] hover:text-[#b42318]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* Set Pills */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {Array.from({ length: totalSetsToShow }, (_, i) => i + 1).map(
                    (setNum) => {
                      const log = ex.set_logs.find(
                        (s) => s.set_number === setNum,
                      );
                      const done = log
                        ? log.completed
                        : ex.completed_sets >= setNum;
                      const isDrop = Boolean(log?.is_drop_set);
                      const dropSummary =
                        isDrop && log?.drops.length
                          ? ` → ${log.drops
                              .map(
                                (d) =>
                                  `${d.actual_weight_kg}kg×${d.actual_reps}`,
                              )
                              .join(" → ")}`
                          : "";
                      return (
                        <button
                          key={setNum}
                          type="button"
                          title={
                            log
                              ? `Set ${setNum}: ${log.actual_weight_kg}kg×${log.actual_reps}${dropSummary}`
                              : `Toggle set ${setNum}`
                          }
                          onClick={() => void handleSetClick(ex, setNum)}
                          className={`inline-flex h-7 items-center gap-1 rounded-full border px-3 font-mono text-xs font-semibold tabular-nums transition-colors ${
                            done
                              ? isDrop
                                ? "border-[#9c5221] bg-[#9c5221] text-white"
                                : "border-[#4d6b18] bg-[#4d6b18] text-white"
                              : isDrop
                                ? "border-[#d4ae86] bg-[#fcf6ef] text-[#9c5221]"
                                : "border-[#d5c6b4] bg-white text-[#432818] hover:border-[#432818]"
                          }`}
                        >
                          {done ? (
                            <Check className="h-3 w-3 stroke-[3]" />
                          ) : null}
                          <span>
                            S{setNum}
                            {isDrop ? "↓" : ""}
                          </span>
                          {log && log.actual_reps > 0 ? (
                            <span className="text-[10px] opacity-85">
                              {log.actual_reps}
                              {log.actual_weight_kg > 0
                                ? `×${log.actual_weight_kg}`
                                : "r"}
                            </span>
                          ) : null}
                        </button>
                      );
                    },
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedExIds((prev) => ({
                        ...prev,
                        [ex.id]: !isExpanded,
                      }))
                    }
                    className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#c9b9a6] bg-[#efe6dc]/70 px-3 py-1 text-xs font-semibold text-[#432818] hover:bg-[#efe6dc]"
                  >
                    Log sets
                    {isExpanded ? (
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
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      isCompleted
                        ? "bg-[#432818] text-[#f9f5ef]"
                        : "text-[#6d5748] hover:bg-[#efe6dc] hover:text-[#2b1d14]"
                    }`}
                  >
                    {isCompleted ? "Done" : "Mark done"}
                  </button>
                </div>

                {/* Actual Per-Set Input Rows */}
                {isExpanded ? (
                  <div className="mt-3 space-y-2 border-t border-[#e4d9cc] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#725d4e]">
                      <span>
                        Suggested: {ex.target_sets} sets × {ex.target_reps}
                        {ex.weight_kg > 0 ? ` @ ${ex.weight_kg} kg` : ""}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const nextSetNum = totalSetsToShow + 1;
                            const baseReps = parseDefaultReps(ex.target_reps);
                            const baseWeight = ex.weight_kg;
                            void onSaveSet(ex.id, nextSetNum, {
                              actual_reps: baseReps,
                              actual_weight_kg: baseWeight,
                              completed: false,
                              is_drop_set: true,
                              drops: [
                                {
                                  actual_reps: baseReps + 2,
                                  actual_weight_kg: Math.max(0, baseWeight - 5),
                                },
                              ],
                            });
                          }}
                          className="inline-flex items-center gap-0.5 font-semibold text-[#9c5221] hover:underline"
                        >
                          <Plus className="h-3 w-3" />
                          Drop set
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateExercise(ex.id, {
                              target_sets: Math.min(20, ex.target_sets + 1),
                            })
                          }
                          className="inline-flex items-center gap-0.5 font-semibold text-[#4d6b18] hover:underline"
                        >
                          <Plus className="h-3 w-3" />
                          Add set
                        </button>
                      </div>
                    </div>
                    {Array.from(
                      { length: totalSetsToShow },
                      (_, i) => i + 1,
                    ).map((setNum) => {
                      const setLog = ex.set_logs.find(
                        (s) => s.set_number === setNum,
                      );
                      return (
                        <SetLogRow
                          key={`${ex.id}-${setNum}`}
                          exercise={ex}
                          setNumber={setNum}
                          canRemoveSet={totalSetsToShow > 1}
                          onSaveSet={onSaveSet}
                          onRemoveSet={async () => {
                            if (setLog) {
                              await onDeleteSet(ex.id, setNum);
                            }
                            if (
                              totalSetsToShow > 1 &&
                              (setNum >= ex.target_sets || !setLog)
                            ) {
                              await onUpdateExercise(ex.id, {
                                target_sets: Math.max(1, ex.target_sets - 1),
                              });
                            }
                          }}
                        />
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Add Exercise Form */}
      {editMode || showAddForm ? (
        showAddForm ? (
          <form
            onSubmit={(e) => void handleCreateExercise(e)}
            className="grid grid-cols-2 gap-2.5 rounded-[24px] border border-[#dfd2c3] bg-[#fdfaf6] p-4 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="Exercise name"
              className="col-span-2 rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18]"
            />
            <input
              type="text"
              value={exTag}
              onChange={(e) => setExTag(e.target.value)}
              placeholder="Muscle"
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
              aria-label="Target sets"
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
                aria-label="Weight kg"
                className="w-full rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-2 font-mono text-xs text-[#2b1d14]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="shrink-0 rounded-full bg-[#4d6b18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a5211] disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-[#c9b9a6] py-2.5 text-xs font-semibold text-[#6d5748] hover:border-[#432818] hover:text-[#2b1d14]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Exercise
          </button>
        )
      ) : null}
    </div>
  );
}
