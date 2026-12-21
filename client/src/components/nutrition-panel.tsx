"use client";

import { Plus, Trash2, Utensils } from "lucide-react";
import { useState } from "react";
import type { DailyNutrition, MealType } from "@/lib/types";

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
  }) => Promise<void>;
  onDeleteMeal: (mealId: number) => Promise<void>;
}

const QUICK_ADD: ReadonlyArray<{
  label: string;
  meal_type: MealType;
  name: string;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_ml: number;
}> = [
  {
    label: "+30g Whey",
    meal_type: "shake",
    name: "Whey Shake",
    calories_kcal: 140,
    protein_g: 30,
    carbs_g: 2,
    fat_g: 1,
    fiber_g: 0,
    water_ml: 350,
  },
  {
    label: "+45g Chicken Meal",
    meal_type: "lunch",
    name: "Chicken & Rice",
    calories_kcal: 500,
    protein_g: 45,
    carbs_g: 52,
    fat_g: 7,
    fiber_g: 3,
    water_ml: 0,
  },
  {
    label: "+25g Eggs",
    meal_type: "breakfast",
    name: "4 Eggs",
    calories_kcal: 280,
    protein_g: 25,
    carbs_g: 2,
    fat_g: 18,
    fiber_g: 0,
    water_ml: 0,
  },
  {
    label: "+500ml Water",
    meal_type: "supplement",
    name: "Water 500ml",
    calories_kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
    water_ml: 500,
  },
];

function ProgressRow({
  label,
  current,
  target,
  unit,
  barClass,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  barClass: string;
}) {
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono tabular-nums text-zinc-200">
          {Math.round(current)}
          <span className="text-zinc-500">
            /{Math.round(target)}
            {unit}
          </span>
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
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
}: NutritionPanelProps) {
  const [name, setName] = useState("");
  const [protein, setProtein] = useState(30);
  const [calories, setCalories] = useState(350);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      return;
    }
    await onAddMeal({
      meal_type: "lunch",
      name: name.trim(),
      calories_kcal: calories,
      protein_g: protein,
      carbs_g: 0,
      fat_g: 0,
      fiber_g: 0,
      water_ml: 0,
    });
    setName("");
  }

  return (
    <section className="flex flex-col gap-3.5 rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4 shadow-lg shadow-black/25">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Utensils className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Diet &amp; Protein
          </h2>
        </div>
        <span className="font-mono text-xs text-zinc-400 tabular-nums">
          C: {Math.round(nutrition.totals.carbs_g)}g · F:{" "}
          {Math.round(nutrition.totals.fat_g)}g · Fib:{" "}
          {Math.round(nutrition.totals.fiber_g)}g
        </span>
      </div>

      <div className="space-y-2.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
        <ProgressRow
          label="Protein"
          current={nutrition.totals.protein_g}
          target={nutrition.targets.protein_g}
          unit="g"
          barClass="bg-emerald-500"
        />
        <ProgressRow
          label="Calories"
          current={nutrition.totals.calories_kcal}
          target={nutrition.targets.calories_kcal}
          unit=" kcal"
          barClass="bg-amber-500"
        />
        <ProgressRow
          label="Water"
          current={nutrition.totals.water_ml}
          target={nutrition.targets.water_ml}
          unit="ml"
          barClass="bg-sky-500"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_ADD.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => void onAddMeal(item)}
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-violet-400/50 hover:bg-violet-500/10"
          >
            <Plus className="h-3 w-3 text-violet-400" />
            {item.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-wrap gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Meal name"
          className="min-w-32 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-violet-400"
        />
        <label className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400">
          <span>P(g)</span>
          <input
            type="number"
            min={0}
            value={protein}
            onChange={(e) => setProtein(Number.parseFloat(e.target.value) || 0)}
            className="w-12 bg-transparent font-mono text-xs text-zinc-100 outline-none"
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
            className="w-14 bg-transparent font-mono text-xs text-zinc-100 outline-none"
          />
        </label>
        <button
          type="submit"
          className="rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-violet-400"
        >
          Log
        </button>
      </form>

      <div className="space-y-1.5">
        {nutrition.entries.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/45 px-3 py-2 text-xs"
          >
            <div className="min-w-0">
              <span className="font-medium text-zinc-100">{entry.name}</span>
              <span className="ml-2 font-mono text-[11px] text-zinc-400 tabular-nums">
                {entry.protein_g}g P · {entry.calories_kcal} kcal
                {entry.water_ml > 0 ? ` · ${entry.water_ml}ml` : ""}
              </span>
            </div>
            <button
              type="button"
              aria-label={`Delete ${entry.name}`}
              onClick={() => void onDeleteMeal(entry.id)}
              className="rounded p-1 text-zinc-500 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
