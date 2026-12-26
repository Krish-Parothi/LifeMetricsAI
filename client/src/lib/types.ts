export type GymStatus = "planned" | "attended" | "rest" | "missed";
export type ExerciseStatus = "pending" | "completed" | "skipped";
export type MealType =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "snack"
  | "shake"
  | "supplement";
export type RuleCategory = "protocol" | "habit" | "penalty";

export interface SplitExercise {
  id: number;
  weekday: number;
  position: number;
  name: string;
  muscle_tag: string;
  target_sets: number;
  target_reps: string;
  target_weight_kg: number;
}

export interface WeeklySplit {
  weekday: number;
  day_name: string;
  muscle_group: string;
  is_rest_day: boolean;
  warmup_plan: string;
  notes: string;
  exercises: SplitExercise[];
}

export interface DropSetEntry {
  id?: number;
  drop_order?: number;
  actual_reps: number;
  actual_weight_kg: number;
}

export interface ExerciseSetLog {
  id: number;
  set_number: number;
  actual_reps: number;
  actual_weight_kg: number;
  completed: boolean;
  is_drop_set: boolean;
  drops: DropSetEntry[];
}

export interface WorkoutHistoryItem {
  log_date: string;
  day_name: string;
  muscle_group: string;
  gym_status: GymStatus;
  warmup_done: boolean;
  completed_exercises: number;
  total_exercises: number;
  completed_sets_total: number;
  target_sets_total: number;
  volume_kg: number;
}

export interface DailyExercise {
  id: number;
  log_date: string;
  position: number;
  name: string;
  muscle_tag: string;
  target_sets: number;
  completed_sets: number;
  target_reps: string;
  weight_kg: number;
  status: ExerciseStatus;
  notes: string;
  set_logs: ExerciseSetLog[];
}

export interface DailyWorkout {
  log_date: string;
  weekday: number;
  day_name: string;
  muscle_group: string;
  gym_status: GymStatus;
  warmup_done: boolean;
  warmup_notes: string;
  workout_notes: string;
  exercises: DailyExercise[];
  completed_sets_total: number;
  target_sets_total: number;
  completed_exercises: number;
  skipped_exercises: number;
}

export interface NutritionTargets {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_ml: number;
}

export interface MealEntry {
  id: number;
  log_date: string;
  meal_type: MealType;
  name: string;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_ml: number;
  micronutrients: string;
  created_at: string;
}

export interface MacroTotals {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_ml: number;
}

export interface DailyNutrition {
  log_date: string;
  targets: NutritionTargets;
  totals: MacroTotals;
  protein_pct: number;
  calories_pct: number;
  water_pct: number;
  protein_goal_hit: boolean;
  hydration_goal_hit: boolean;
  entries: MealEntry[];
}

export interface PointRule {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: RuleCategory;
  points: number;
  is_system: boolean;
  active: boolean;
}

export interface HabitEvent {
  id: number;
  log_date: string;
  rule_id: number | null;
  slug: string;
  title: string;
  points: number;
  note: string;
  created_at: string;
}

export interface ScoreLineItem {
  key: string;
  label: string;
  category: RuleCategory;
  points: number;
  max_points: number | null;
  status: "earned" | "partial" | "pending" | "penalty";
  detail: string;
  event_id: number | null;
}

export interface DailyScore {
  log_date: string;
  protocol_points: number;
  protocol_max_points: number;
  auto_penalty_points: number;
  habit_points: number;
  net_points: number;
  perfect_protocol: boolean;
  items: ScoreLineItem[];
  events: HabitEvent[];
}

export interface DashboardSummary {
  log_date: string;
  total_points: number;
  gym_streak: number;
  clean_streak: number;
  workout: DailyWorkout;
  nutrition: DailyNutrition;
  score: DailyScore;
  rules: PointRule[];
  splits: WeeklySplit[];
}

export interface AnalyticsDayPoint {
  log_date: string;
  muscle_group: string;
  gym_status: GymStatus;
  warmup_done: boolean;
  completed_exercises: number;
  total_exercises: number;
  protein_g: number;
  protein_target_g: number;
  calories_kcal: number;
  water_ml: number;
  protocol_points: number;
  net_points: number;
  perfect_protocol: boolean;
  relapsed: boolean;
}

export interface AnalyticsSummary {
  end_date: string;
  days: number;
  total_points: number;
  gym_streak: number;
  clean_streak: number;
  average_score: number;
  gym_adherence_pct: number;
  protein_hit_days: number;
  perfect_days: number;
  trend: AnalyticsDayPoint[];
  recent_events: HabitEvent[];
}
