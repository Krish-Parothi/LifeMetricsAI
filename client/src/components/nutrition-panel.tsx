"use client";

import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Leaf,
  Plus,
  Settings2,
  Trash2,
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
  variant?: "full" | "compact";
}

const MOST_COMMON_FOODS: ReadonlyArray<{
  label: string;
  solid?: boolean;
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
    label: "200g Curd · 7g P",
    solid: true,
    meal_type: "snack",
    name: "200g Curd (Dahi)",
    calories_kcal: 120,
    protein_g: 7,
    carbs_g: 9,
    fat_g: 6,
    fiber_g: 0,
    water_ml: 0,
    micronutrients: "Calcium, Probiotics, B12",
  },
  {
    label: "4 Boiled Eggs · 25g P",
    meal_type: "breakfast",
    name: "4 Boiled Eggs",
    calories_kcal: 310,
    protein_g: 25,
    carbs_g: 2,
    fat_g: 21,
    fiber_g: 0,
    water_ml: 0,
    micronutrients: "Choline, Vitamin D, B12, Selenium",
  },
  {
    label: "100g Paneer · 18g P",
    solid: true,
    meal_type: "lunch",
    name: "100g Paneer",
    calories_kcal: 265,
    protein_g: 18,
    carbs_g: 4,
    fat_g: 20,
    fiber_g: 0,
    water_ml: 0,
    micronutrients: "Calcium, Phosphorus, B12",
  },
  {
    label: "50g Chana Sattu · 10.5g P",
    meal_type: "shake",
    name: "50g Chana Sattu",
    calories_kcal: 190,
    protein_g: 10.5,
    carbs_g: 31,
    fat_g: 2.5,
    fiber_g: 7,
    water_ml: 0,
    micronutrients: "Iron, Magnesium, Potassium",
  },
  {
    label: "50g Soya Chunks · 26g P",
    solid: true,
    meal_type: "dinner",
    name: "50g Soya Chunks (dry)",
    calories_kcal: 172,
    protein_g: 26,
    carbs_g: 16.5,
    fat_g: 0.3,
    fiber_g: 6.5,
    water_ml: 0,
    micronutrients: "Iron, Calcium, Folate",
  },
  {
    label: "500ml Milk · 16g P",
    meal_type: "shake",
    name: "500ml Milk",
    calories_kcal: 300,
    protein_g: 16,
    carbs_g: 24,
    fat_g: 15,
    fiber_g: 0,
    water_ml: 500,
    micronutrients: "Calcium, Vitamin B12, D",
  },
];

function MacroTile({
  label,
  value,
  target,
  unit,
  tone = "outline",
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  tone?: "espresso" | "olive" | "outline";
}) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const styles =
    tone === "espresso"
      ? "bg-[#432818] text-[#f9f5ef] border-transparent shadow-sm"
      : tone === "olive"
        ? "bg-[#4d6b18] text-white border-transparent shadow-sm"
        : "bg-[#fdfaf6]/70 text-[#2b1d14] border-[#cbb9a4]";
  const subText =
    tone === "espresso"
      ? "text-[#d9cab8]"
      : tone === "olive"
        ? "text-[#dcecc9]"
        : "text-[#7a6554]";
  const track =
    tone === "espresso"
      ? "bg-white/15"
      : tone === "olive"
        ? "bg-white/20"
        : "bg-[#dfd2c3]";
  const fill =
    tone === "espresso"
      ? "bg-[#e9dccb]"
      : tone === "olive"
        ? "bg-white"
        : "bg-[#4d6b18]";

  return (
    <div className={`rounded-[22px] border p-4 ${styles}`}>
      <p className={`text-[11px] font-medium ${subText}`}>{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold tabular-nums leading-tight">
        {Math.round(value)}
        <span className={`ml-0.5 text-xs font-normal ${subText}`}>{unit}</span>
      </p>
      <p className={`mt-0.5 font-mono text-[10px] tabular-nums ${subText}`}>
        of {Math.round(target)}
        {unit}
      </p>
      <div className={`mt-2.5 h-1.5 overflow-hidden rounded-full ${track}`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${fill}`}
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
  variant = "full",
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
      setShowCustomForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTargets(e: React.FormEvent) {
    e.preventDefault();
    await onUpdateTargets(targetDraft);
    setShowTargets(false);
  }

  const remainingProtein = Math.max(
    0,
    Math.round(nutrition.targets.protein_g - nutrition.totals.protein_g),
  );

  return (
    <div className="space-y-5">
      {/* Editorial Hero Nutrition Card (inspired by Images 1 & 3) */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#d6e0ca] bg-gradient-to-br from-[#f2e9de] via-[#f5f3ea] to-[#eaf6e1] p-6">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 280"
          fill="none"
          className="pointer-events-none absolute right-0 bottom-0 h-full w-auto opacity-30"
        >
          <path
            d="M120 260 C 200 20, 310 310, 420 90 C 480 -20, 540 160, 620 40"
            stroke="#432818"
            strokeWidth="1.2"
          />
        </svg>

        <div
          className={`relative grid grid-cols-1 gap-6 ${
            variant === "full" ? "lg:grid-cols-12 lg:items-center" : ""
          }`}
        >
          {/* Left Editorial Copy & Pills */}
          <div
            className={
              variant === "full" ? "space-y-4 lg:col-span-6" : "space-y-4"
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c3d3b1] bg-white/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#4d6b18]">
                <Leaf className="h-3 w-3" />
                Nutrition Made Simple
              </span>
              {nutrition.protein_goal_hit ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#4d6b18] px-2.5 py-1 text-[11px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  Protein Hit
                </span>
              ) : null}
              {nutrition.hydration_goal_hit ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#432818] px-2.5 py-1 text-[11px] font-semibold text-[#f9f5ef]">
                  <Droplets className="h-3 w-3" />
                  Hydrated
                </span>
              ) : null}
            </div>

            <div>
              <h2
                className={`${
                  variant === "full" ? "text-3xl sm:text-4xl" : "text-2xl"
                } font-bold tracking-tight text-[#2b1d14]`}
              >
                Fuel{" "}
                <span className="text-[#4d6b18]">
                  {variant === "full" ? "Every Day" : "Today"}
                </span>
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-5 text-[#6d5748] sm:text-sm">
                {remainingProtein > 0
                  ? `${remainingProtein}g protein left to hit today's goal. Tap your most common foods or log a custom meal.`
                  : "You hit today's daily protein goal. Keep hydrating and hit your fiber target."}
              </p>
            </div>

            {/* Action Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCustomForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4d6b18] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#3a5211]"
              >
                <Plus className="h-3.5 w-3.5" />
                {showCustomForm ? "Hide Form" : "Log Custom Meal"}
              </button>
              <button
                type="button"
                onClick={() => setShowTargets((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#c9b9a6] bg-[#fdfaf6]/80 px-4 py-2 text-xs font-semibold text-[#432818] transition-colors hover:bg-white"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Daily Targets
              </button>
            </div>

            {/* Most Common Quick-Add Foods */}
            <div className="space-y-1.5 pt-1">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[#7a6554]">
                Most Common
              </p>
              <div className="flex flex-wrap gap-2">
                {MOST_COMMON_FOODS.map((food) => (
                  <button
                    key={food.label}
                    type="button"
                    onClick={() =>
                      void onAddMeal({
                        meal_type: food.meal_type,
                        name: food.name,
                        calories_kcal: food.calories_kcal,
                        protein_g: food.protein_g,
                        carbs_g: food.carbs_g,
                        fat_g: food.fat_g,
                        fiber_g: food.fiber_g,
                        water_ml: food.water_ml,
                        micronutrients: food.micronutrients,
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-transform hover:-translate-y-0.5 ${
                      food.solid
                        ? "bg-[#432818] text-[#f9f5ef] hover:bg-[#2b1a10]"
                        : "border border-[#cbb9a4] bg-[#fdfaf6]/75 text-[#432818] hover:bg-white"
                    }`}
                  >
                    <Plus className="h-3 w-3 opacity-80" />
                    {food.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Floating Macro Tiles (Image 1 aesthetic) */}
          <div
            className={`grid grid-cols-2 gap-3 ${
              variant === "full" ? "lg:col-span-6" : ""
            }`}
          >
            <MacroTile
              label="Protein"
              value={nutrition.totals.protein_g}
              target={nutrition.targets.protein_g}
              unit="g"
              tone="espresso"
            />
            <MacroTile
              label="Calories"
              value={nutrition.totals.calories_kcal}
              target={nutrition.targets.calories_kcal}
              unit="kcal"
              tone="outline"
            />
            <MacroTile
              label="Water"
              value={nutrition.totals.water_ml}
              target={nutrition.targets.water_ml}
              unit="ml"
              tone="outline"
            />
            <MacroTile
              label="Fiber"
              value={nutrition.totals.fiber_g}
              target={nutrition.targets.fiber_g}
              unit="g"
              tone="olive"
            />
          </div>
        </div>

        {/* Quiet secondary macros row */}
        <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#dfd2c3]/80 pt-3 text-xs text-[#6d5748]">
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
            className="inline-flex items-center gap-1 font-semibold text-[#432818] hover:underline"
          >
            {showMoreMacros ? "Hide macro tiles" : "All macros"}
            {showMoreMacros ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {showMoreMacros ? (
          <div className="relative mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MacroTile
              label="Carbs"
              value={nutrition.totals.carbs_g}
              target={nutrition.targets.carbs_g}
              unit="g"
              tone="outline"
            />
            <MacroTile
              label="Fat"
              value={nutrition.totals.fat_g}
              target={nutrition.targets.fat_g}
              unit="g"
              tone="outline"
            />
            <MacroTile
              label="Fiber"
              value={nutrition.totals.fiber_g}
              target={nutrition.targets.fiber_g}
              unit="g"
              tone="espresso"
            />
          </div>
        ) : null}
      </section>

      {/* Targets Drawer */}
      {showTargets ? (
        <form
          onSubmit={(e) => void handleSaveTargets(e)}
          className="grid grid-cols-2 gap-3 rounded-[24px] border border-[#dfd2c3] bg-[#fdfaf6] p-5 sm:grid-cols-6"
        >
          <label className="space-y-1 text-[11px] font-medium text-[#6d5748]">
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
              className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
            />
          </label>
          <label className="space-y-1 text-[11px] font-medium text-[#6d5748]">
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
              className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
            />
          </label>
          <label className="space-y-1 text-[11px] font-medium text-[#6d5748]">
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
              className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
            />
          </label>
          <label className="space-y-1 text-[11px] font-medium text-[#6d5748]">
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
              className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
            />
          </label>
          <label className="space-y-1 text-[11px] font-medium text-[#6d5748]">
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
              className="w-full rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 font-mono text-xs text-[#2b1d14]"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-full bg-[#432818] px-4 py-2 text-xs font-semibold text-[#f9f5ef] hover:bg-[#2b1a10]"
            >
              Save Targets
            </button>
          </div>
        </form>
      ) : null}

      {/* Custom Meal Form */}
      {showCustomForm ? (
        <form
          onSubmit={(e) => void handleSubmitMeal(e)}
          className="grid grid-cols-2 gap-2.5 rounded-[24px] border border-[#dfd2c3] bg-[#fdfaf6] p-5 sm:grid-cols-8"
        >
          <select
            aria-label="Meal type"
            value={mealType}
            onChange={(e) => setMealType(e.target.value as MealType)}
            className="rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-2 text-xs text-[#2b1d14]"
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
            className="col-span-2 rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18] sm:col-span-3"
          />
          <label className="flex items-center gap-1 rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-1.5 text-[11px] text-[#725d4e]">
            <span>P</span>
            <input
              type="number"
              min={0}
              value={protein}
              onChange={(e) =>
                setProtein(Number.parseFloat(e.target.value) || 0)
              }
              className="w-full bg-transparent font-mono text-xs text-[#2b1d14] outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-1.5 text-[11px] text-[#725d4e]">
            <span>Kcal</span>
            <input
              type="number"
              min={0}
              value={calories}
              onChange={(e) =>
                setCalories(Number.parseFloat(e.target.value) || 0)
              }
              className="w-full bg-transparent font-mono text-xs text-[#2b1d14] outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-1.5 text-[11px] text-[#725d4e]">
            <span>C</span>
            <input
              type="number"
              min={0}
              value={carbs}
              onChange={(e) => setCarbs(Number.parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent font-mono text-xs text-[#2b1d14] outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-1.5 text-[11px] text-[#725d4e]">
            <span>F</span>
            <input
              type="number"
              min={0}
              value={fat}
              onChange={(e) => setFat(Number.parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent font-mono text-xs text-[#2b1d14] outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-1.5 text-[11px] text-[#725d4e]">
            <span>Fib</span>
            <input
              type="number"
              min={0}
              value={fiber}
              onChange={(e) => setFiber(Number.parseFloat(e.target.value) || 0)}
              className="w-full bg-transparent font-mono text-xs text-[#2b1d14] outline-none"
            />
          </label>
          <label className="flex items-center gap-1 rounded-xl border border-[#dfd2c3] bg-white px-2.5 py-1.5 text-[11px] text-[#725d4e]">
            <span>ml</span>
            <input
              type="number"
              min={0}
              step={50}
              value={water}
              onChange={(e) =>
                setWater(Number.parseInt(e.target.value, 10) || 0)
              }
              className="w-full bg-transparent font-mono text-xs text-[#2b1d14] outline-none"
            />
          </label>
          <input
            type="text"
            value={micros}
            onChange={(e) => setMicros(e.target.value)}
            placeholder="Micronutrients / vitamins (optional)"
            className="col-span-2 rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-xs text-[#2b1d14] outline-none focus:border-[#4d6b18] sm:col-span-4"
          />
          <button
            type="submit"
            disabled={submitting}
            className="col-span-2 rounded-full bg-[#4d6b18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a5211] disabled:opacity-50 sm:col-span-2"
          >
            Save Meal
          </button>
        </form>
      ) : null}

      {/* Logged Meals List */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-[#2b1d14]">
            Logged Today ({nutrition.entries.length})
          </h3>
        </div>
        {nutrition.entries.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#d5c6b4] bg-[#fdfaf6]/60 py-8 text-center text-xs text-[#7a6554]">
            No meals logged yet today. Click Log Custom Meal above to add one.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {nutrition.entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 rounded-[22px] border border-[#dfd2c3] bg-[#fdfaf6] px-4 py-3.5 transition-colors hover:bg-white"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#efe6dc] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6d5748]">
                      {entry.meal_type}
                    </span>
                    <span className="text-sm font-semibold text-[#2b1d14]">
                      {entry.name}
                    </span>
                    {entry.micronutrients ? (
                      <span className="text-xs text-[#4d6b18]">
                        · {entry.micronutrients}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#725d4e] tabular-nums">
                    {entry.protein_g}g P · {entry.calories_kcal} kcal ·{" "}
                    {entry.carbs_g}g C · {entry.fat_g}g F · {entry.fiber_g}g
                    fiber
                    {entry.water_ml > 0 ? ` · ${entry.water_ml}ml water` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${entry.name}`}
                  onClick={() => void onDeleteMeal(entry.id)}
                  className="rounded-full p-2 text-[#9c8776] transition-colors hover:bg-[#fdf0ee] hover:text-[#b42318]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
