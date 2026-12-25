"use client";

import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Plus,
  Settings2,
  Trash2,
  Utensils,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { DailyNutrition, MealType, NutritionTargets } from "@/lib/types";

interface NutritionPanelProps {
  nutrition: DailyNutrition;
  onAddMeal: (payload: {
    meal_type: MealType;
    name: string;
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
    water_ml: number;
    micronutrients?: string;
  }) => Promise<void>;
  onDeleteMeal: (mealId: number) => Promise<void>;
  onUpdateTargets: (payload: Partial<NutritionTargets>) => Promise<void>;
}

const MEAL_PRESETS: ReadonlyArray<{
  label: string;
  meal_type: MealType;
  name: string;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_ml: number;
  micronutrients: string;
}> = [
  {
    label: "Whey Shake (30g P)",
    meal_type: "shake",
    name: "Whey Isolate Shake",
    calories_kcal: 140,
    protein_g: 30,
    carbs_g: 2,
    fat_g: 1,
    fiber_g: 0,
    water_ml: 350,
    micronutrients: "BCAAs",
  },
  {
    label: "Chicken 200g & Rice (48g P)",
    meal_type: "lunch",
    name: "Grilled Chicken Breast & Basmati Rice",
    calories_kcal: 520,
    protein_g: 48,
    carbs_g: 56,
    fat_g: 7,
    fiber_g: 3,
    water_ml: 0,
    micronutrients: "B6, Niacin, Potassium",
  },
  {
    label: "4 Eggs + Oats (34g P)",
    meal_type: "breakfast",
    name: "4 Whole Eggs + Rolled Oats",
    calories_kcal: 490,
    protein_g: 34,
    carbs_g: 38,
    fat_g: 21,
    fiber_g: 6,
    water_ml: 0,
    micronutrients: "Choline, Vitamin D, Iron",
  },
  {
    label: "Paneer / Tofu Bowl (32g P)",
    meal_type: "dinner",
    name: "High-Protein Paneer & Veggies Bowl",
    calories_kcal: 480,
    protein_g: 32,
    carbs_g: 28,
    fat_g: 22,
    fiber_g: 8,
    water_ml: 0,
    micronutrients: "Calcium, Magnesium, Fiber",
  },
  {
    label: "+500ml Water",
    meal_type: "supplement",
    name: "Hydration 500ml",
    calories_kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
    water_ml: 500,
    micronutrients: "Electrolytes",
  },
  {
    label: "Creatine 5g + Multi",
    meal_type: "supplement",
    name: "Creatine Monohydrate 5g + Multivitamin",
    calories_kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
    water_ml: 300,
    micronutrients: "Creatine 5g, Zinc, Vit D3, Omega-3",
  },
];

function MacroBar({
  label,
  current,
  target,
  unit,
  colorClass,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  colorClass: string;
}) {
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-300">{label}</span>
        <span className="font-mono tabular-nums text-zinc-200">
          {Math.round(current)}
          <span className="text-zinc-500">
            /{Math.round(target)}
            {unit}
          </span>
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function NutritionPanel({
  nutrition,
  onAddMeal,
  onDeleteMeal,
  onUpdateTargets,
}: NutritionPanelProps) {
  const [showTargets, setShowTargets] = useState(false);
  const [showMoreMacros, setShowMoreMacros] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [targetDraft, setTargetDraft] = useState<NutritionTargets>(
    nutrition.targets,
  );

  const [mealType, setMealType] = useState<MealType>("lunch");
  const [name, setName] = useState("");
  const [calories, setCalories] = useState(400);
  const [protein, setProtein] = useState(35);
  const [carbs, setCarbs] = useState(35);
  const [fat, setFat] = useState(10);
  const [fiber, setFiber] = useState(5);
  const [water, setWater] = useState(0);
  const [micros, setMicros] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTargetDraft(nutrition.targets);
  }, [nutrition.targets]);

  async function handleSubmitMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await onAddMeal({
        meal_type: mealType,
        name: name.trim(),
        calories_kcal: calories,
        protein_g: protein,
        carbs_g: carbs,
        fat_g: fat,
        fiber_g: fiber,
        water_ml: water,
        micronutrients: micros.trim(),
      });
      setName("");
      setMicros("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTargets(e: React.FormEvent) {
    e.preventDefault();
    await onUpdateTargets(targetDraft);
    setShowTargets(false);
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5 shadow-xl shadow-black/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/12 px-2.5 py-1 text-xs font-medium text-violet-300">
              <Utensils className="h-3.5 w-3.5" />
              Diet &amp; Nutrients
            </span>
            {nutrition.protein_goal_hit ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Protein Target Hit (+20 pts)
              </span>
            ) : null}
            {nutrition.hydration_goal_hit ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                <Droplets className="h-3 w-3" />
                Hydrated (+10 pts)
              </span>
            ) : null}
          </div>
          <p className="mt-1 font-mono text-xs text-zinc-400 tabular-nums">
            {nutrition.totals.protein_g}g / {nutrition.targets.protein_g}g
            protein ({nutrition.protein_pct}%) ·{" "}
            {nutrition.totals.calories_kcal} / {nutrition.targets.calories_kcal}{" "}
            kcal
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTargets((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
        >
          <Settings2 className="h-3.5 w-3.5" />
          Daily Targets
        </button>
      </div>

      {showTargets ? (
        <form
          onSubmit={(e) => void handleSaveTargets(e)}
          className="grid grid-cols-2 gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 sm:grid-cols-6"
        >
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span>Protein (g)</span>
            <input
              type="number"
              min={20}
              max={500}
              value={targetDraft.protein_g}
              onChange={(e) =>
                setTargetDraft((prev) => ({
                  ...prev,
                  protein_g: Number.parseFloat(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
            />
          </label>
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span>Calories</span>
            <input
              type="number"
              min={500}
              max={10000}
              value={targetDraft.calories_kcal}
              onChange={(e) =>
                setTargetDraft((prev) => ({
                  ...prev,
                  calories_kcal: Number.parseInt(e.target.value, 10) || 500,
                }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
            />
          </label>
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span>Carbs (g)</span>
            <input
              type="number"
              min={0}
              value={targetDraft.carbs_g}
              onChange={(e) =>
                setTargetDraft((prev) => ({
                  ...prev,
                  carbs_g: Number.parseFloat(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
            />
          </label>
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span>Fat (g)</span>
            <input
              type="number"
              min={0}
              value={targetDraft.fat_g}
              onChange={(e) =>
                setTargetDraft((prev) => ({
                  ...prev,
                  fat_g: Number.parseFloat(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
            />
          </label>
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span>Water (ml)</span>
            <input
              type="number"
              min={500}
              step={250}
              value={targetDraft.water_ml}
              onChange={(e) =>
                setTargetDraft((prev) => ({
                  ...prev,
                  water_ml: Number.parseInt(e.target.value, 10) || 500,
                }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Save Targets
            </button>
          </div>
        </form>
      ) : null}

      {/* Macro Bars */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <MacroBar
            label="Protein"
            current={nutrition.totals.protein_g}
            target={nutrition.targets.protein_g}
            unit="g"
            colorClass="bg-gradient-to-r from-emerald-500 to-teal-400"
          />
          <MacroBar
            label="Calories"
            current={nutrition.totals.calories_kcal}
            target={nutrition.targets.calories_kcal}
            unit=" kcal"
            colorClass="bg-gradient-to-r from-amber-500 to-orange-400"
          />
          <MacroBar
            label="Water"
            current={nutrition.totals.water_ml}
            target={nutrition.targets.water_ml}
            unit="ml"
            colorClass="bg-gradient-to-r from-sky-500 to-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-zinc-400">
          <span className="font-mono tabular-nums">
            Carbs {Math.round(nutrition.totals.carbs_g)}/
            {Math.round(nutrition.targets.carbs_g)}g · Fat{" "}
            {Math.round(nutrition.totals.fat_g)}/
            {Math.round(nutrition.targets.fat_g)}g · Fiber{" "}
            {Math.round(nutrition.totals.fiber_g)}/
            {Math.round(nutrition.targets.fiber_g)}g
          </span>
          <button
            type="button"
            onClick={() => setShowMoreMacros((prev) => !prev)}
            className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-200"
          >
            {showMoreMacros ? "Hide bars" : "More macros"}
            {showMoreMacros ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>

        {showMoreMacros ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <MacroBar
              label="Carbs"
              current={nutrition.totals.carbs_g}
              target={nutrition.targets.carbs_g}
              unit="g"
              colorClass="bg-violet-500"
            />
            <MacroBar
              label="Fats"
              current={nutrition.totals.fat_g}
              target={nutrition.targets.fat_g}
              unit="g"
              colorClass="bg-rose-400"
            />
            <MacroBar
              label="Fiber"
              current={nutrition.totals.fiber_g}
              target={nutrition.targets.fiber_g}
              unit="g"
              colorClass="bg-lime-400"
            />
          </div>
        ) : null}
      </div>

      {/* 1-Click Presets */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Quick Add Fuel &amp; Nutrients
          </p>
          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <Plus className="h-3 w-3" />
            {showCustomForm ? "Hide Form" : "Custom Meal"}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MEAL_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                void onAddMeal({
                  meal_type: preset.meal_type,
                  name: preset.name,
                  calories_kcal: preset.calories_kcal,
                  protein_g: preset.protein_g,
                  carbs_g: preset.carbs_g,
                  fat_g: preset.fat_g,
                  fiber_g: preset.fiber_g,
                  water_ml: preset.water_ml,
                  micronutrients: preset.micronutrients,
                })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs text-zinc-200 transition-colors hover:border-violet-400/50 hover:bg-violet-500/10"
            >
              <Plus className="h-3 w-3 text-violet-400" />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Meal Logger */}
      {showCustomForm ? (
        <form
          onSubmit={(e) => void handleSubmitMeal(e)}
          className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 sm:grid-cols-8"
        >
          <select
            aria-label="Meal type"
            value={mealType}
            onChange={(e) => setMealType(e.target.value as MealType)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
          >
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="snack">Snack</option>
            <option value="shake">Shake</option>
            <option value="supplement">Supplement</option>
          </select>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Meal or nutrient item"
            className="col-span-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-violet-400 sm:col-span-3"
          />
          <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
            <span>P</span>
            <input
              type="number"
              min={0}
              value={protein}
              onChange={(e) =>
                setProtein(Number.parseFloat(e.target.value) || 0)
              }
              className="w-full bg-transparent font-mono text-xs text-zinc-100 outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
            <span>Kcal</span>
            <input
              type="number"
              min={0}
              value={calories}
              onChange={(e) =>
                setCalories(Number.parseFloat(e.target.value) || 0)
              }
              className="w-full bg-transparent font-mono text-xs text-zinc-100 outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
            <span>C</span>
            <input
              type="number"
              min={0}
              value={carbs}
              onChange={(e) => setCarbs(Number.parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent font-mono text-xs text-zinc-100 outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
            <span>F</span>
            <input
              type="number"
              min={0}
              value={fat}
              onChange={(e) => setFat(Number.parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent font-mono text-xs text-zinc-100 outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
            <span>Fib</span>
            <input
              type="number"
              min={0}
              value={fiber}
              onChange={(e) => setFiber(Number.parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent font-mono text-xs text-zinc-100 outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
            <span>ml</span>
            <input
              type="number"
              min={0}
              step={50}
              value={water}
              onChange={(e) =>
                setWater(Number.parseInt(e.target.value, 10) || 0)
              }
              className="w-full bg-transparent font-mono text-xs text-zinc-100 outline-none"
            />
          </label>
          <input
            type="text"
            value={micros}
            onChange={(e) => setMicros(e.target.value)}
            placeholder="Micronutrients / vitamins (optional)"
            className="col-span-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-violet-400 sm:col-span-4"
          />
          <button
            type="submit"
            disabled={submitting}
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-violet-400 disabled:opacity-50 sm:col-span-2"
          >
            <Flame className="h-3.5 w-3.5" />
            Log Meal
          </button>
        </form>
      ) : null}

      {/* Meal Entries */}
      <div className="space-y-2">
        {nutrition.entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 py-5 text-center text-xs text-zinc-500">
            No meals or nutrients logged yet for this day.
          </p>
        ) : (
          nutrition.entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                    {entry.meal_type}
                  </span>
                  <span className="font-medium text-zinc-100">
                    {entry.name}
                  </span>
                  {entry.micronutrients ? (
                    <span className="text-[11px] text-violet-300">
                      · {entry.micronutrients}
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                  {entry.protein_g}g P · {entry.calories_kcal} kcal ·{" "}
                  {entry.carbs_g}g C · {entry.fat_g}g F · {entry.fiber_g}g fiber
                  {entry.water_ml > 0 ? ` · ${entry.water_ml}ml water` : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Delete ${entry.name}`}
                onClick={() => void onDeleteMeal(entry.id)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
