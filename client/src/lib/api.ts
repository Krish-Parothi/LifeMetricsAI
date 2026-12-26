import type {
  AnalyticsSummary,
  DailyExercise,
  DailyNutrition,
  DailyScore,
  DailyWorkout,
  DashboardSummary,
  ExerciseStatus,
  GymStatus,
  MealType,
  NutritionTargets,
  PointRule,
  SplitExercise,
  WeeklySplit,
  WorkoutHistoryItem,
} from "@/lib/types";

export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  timestamp_ms: number;
}

export interface RuntimeInfoResponse {
  service: string;
  version: string;
  environment: string;
  python_version: string;
  asgi_server: string;
  event_loop: string;
  json_engine: string;
}

export interface PingRequest {
  client_sent_at_ms?: number;
  payload?: string;
}

export interface PingResponse {
  ok: boolean;
  server_received_at_ms: number;
  client_sent_at_ms: number | null;
  server_processing_us: number;
  echo: string | null;
}

export interface TimedApiResult<T> {
  data: T;
  roundTripMs: number;
  serverTimingMs: number | null;
}

function parseServerTimingMs(header: string | null): number | null {
  if (!header) {
    return null;
  }
  const match = /dur=([0-9.]+)/.exec(header);
  if (!match?.[1]) {
    return null;
  }
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<TimedApiResult<T>> {
  const startedAt = performance.now();
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorPayload = (await response.json()) as { detail?: string };
      if (errorPayload.detail) {
        message = errorPayload.detail;
      }
    } catch {
      // Ignore invalid error body
    }
    throw new Error(message);
  }

  const data = (await response.json()) as T;
  return {
    data,
    roundTripMs: performance.now() - startedAt,
    serverTimingMs: parseServerTimingMs(response.headers.get("server-timing")),
  };
}

export function fetchHealth(signal?: AbortSignal) {
  return apiRequest<HealthResponse>("/api/health", { method: "GET", signal });
}

export function fetchRuntimeInfo(signal?: AbortSignal) {
  return apiRequest<RuntimeInfoResponse>("/api/v1/info", {
    method: "GET",
    signal,
  });
}

export function pingBackend(payload: PingRequest, signal?: AbortSignal) {
  return apiRequest<PingResponse>("/api/v1/ping", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
}

export function fetchDashboard(logDate: string, signal?: AbortSignal) {
  return apiRequest<DashboardSummary>(`/api/v1/dashboard/${logDate}`, {
    method: "GET",
    signal,
  });
}

export function fetchAnalytics(
  endDate: string,
  days = 14,
  signal?: AbortSignal,
) {
  return apiRequest<AnalyticsSummary>(
    `/api/v1/analytics?end_date=${encodeURIComponent(endDate)}&days=${days}`,
    { method: "GET", signal },
  );
}

export function updateDailyWorkout(
  logDate: string,
  payload: {
    muscle_group?: string;
    gym_status?: GymStatus;
    warmup_done?: boolean;
    warmup_notes?: string;
    workout_notes?: string;
    apply_split_weekday?: number;
  },
) {
  return apiRequest<DailyWorkout>(`/api/v1/workouts/${logDate}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function addDailyExercise(
  logDate: string,
  payload: {
    name: string;
    muscle_tag?: string;
    target_sets: number;
    target_reps: string;
    weight_kg: number;
    notes?: string;
  },
) {
  return apiRequest<DailyWorkout>(`/api/v1/workouts/${logDate}/exercises`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateDailyExercise(
  exerciseId: number,
  payload: {
    name?: string;
    muscle_tag?: string;
    target_sets?: number;
    completed_sets?: number;
    target_reps?: string;
    weight_kg?: number;
    status?: ExerciseStatus;
    notes?: string;
  },
) {
  return apiRequest<DailyExercise>(`/api/v1/workouts/exercises/${exerciseId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteDailyExercise(exerciseId: number) {
  return apiRequest<DailyWorkout>(`/api/v1/workouts/exercises/${exerciseId}`, {
    method: "DELETE",
  });
}

export function reorderDailyExercises(logDate: string, exerciseIds: number[]) {
  return apiRequest<DailyWorkout>(
    `/api/v1/workouts/${logDate}/exercises/reorder`,
    {
      method: "PUT",
      body: JSON.stringify({ exercise_ids: exerciseIds }),
    },
  );
}

export function upsertExerciseSet(
  exerciseId: number,
  setNumber: number,
  payload: {
    actual_reps: number;
    actual_weight_kg: number;
    completed?: boolean;
    is_drop_set?: boolean;
    drops?: Array<{ actual_reps: number; actual_weight_kg: number }>;
  },
) {
  return apiRequest<DailyExercise>(
    `/api/v1/workouts/exercises/${exerciseId}/sets/${setNumber}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}

export function deleteExerciseSet(exerciseId: number, setNumber: number) {
  return apiRequest<DailyExercise>(
    `/api/v1/workouts/exercises/${exerciseId}/sets/${setNumber}`,
    {
      method: "DELETE",
    },
  );
}

export function fetchWorkoutHistory(
  endDate: string,
  days = 7,
  signal?: AbortSignal,
) {
  return apiRequest<WorkoutHistoryItem[]>(
    `/api/v1/workouts/history/recent?end_date=${encodeURIComponent(endDate)}&days=${days}`,
    { method: "GET", signal },
  );
}

export function updateWeeklySplit(
  weekday: number,
  payload: {
    muscle_group?: string;
    is_rest_day?: boolean;
    warmup_plan?: string;
    notes?: string;
  },
) {
  return apiRequest<WeeklySplit>(`/api/v1/splits/${weekday}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function addSplitExercise(
  weekday: number,
  payload: {
    name: string;
    muscle_tag?: string;
    target_sets: number;
    target_reps: string;
    target_weight_kg: number;
  },
) {
  return apiRequest<WeeklySplit>(`/api/v1/splits/${weekday}/exercises`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateSplitExercise(
  exerciseId: number,
  payload: {
    name?: string;
    muscle_tag?: string;
    target_sets?: number;
    target_reps?: string;
    target_weight_kg?: number;
  },
) {
  return apiRequest<SplitExercise>(`/api/v1/splits/exercises/${exerciseId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteSplitExercise(exerciseId: number) {
  return apiRequest<WeeklySplit>(`/api/v1/splits/exercises/${exerciseId}`, {
    method: "DELETE",
  });
}

export function reorderSplitExercises(weekday: number, exerciseIds: number[]) {
  return apiRequest<WeeklySplit>(
    `/api/v1/splits/${weekday}/exercises/reorder`,
    {
      method: "PUT",
      body: JSON.stringify({ exercise_ids: exerciseIds }),
    },
  );
}

export function addMealEntry(
  logDate: string,
  payload: {
    meal_type: MealType;
    name: string;
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
    water_ml: number;
    micronutrients?: string;
  },
) {
  return apiRequest<DailyNutrition>(`/api/v1/nutrition/${logDate}/meals`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteMealEntry(mealId: number) {
  return apiRequest<DailyNutrition>(`/api/v1/nutrition/meals/${mealId}`, {
    method: "DELETE",
  });
}

export function updateNutritionTargets(payload: Partial<NutritionTargets>) {
  return apiRequest<NutritionTargets>("/api/v1/nutrition/targets", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function logHabitEvent(
  logDate: string,
  payload: {
    rule_id?: number;
    slug?: string;
    title?: string;
    points?: number;
    note?: string;
  },
) {
  return apiRequest<DailyScore>(`/api/v1/points/${logDate}/events`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteHabitEvent(eventId: number) {
  return apiRequest<DailyScore>(`/api/v1/points/events/${eventId}`, {
    method: "DELETE",
  });
}

export function createPointRule(payload: {
  title: string;
  description?: string;
  category: "habit" | "penalty";
  points: number;
}) {
  return apiRequest<PointRule>("/api/v1/points/rules", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updatePointRule(
  ruleId: number,
  payload: {
    title?: string;
    description?: string;
    points?: number;
    active?: boolean;
  },
) {
  return apiRequest<PointRule>(`/api/v1/points/rules/${ruleId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
