"use client";

import { Award, BarChart3, Dumbbell, Flame, ShieldAlert } from "lucide-react";
import { formatShortDay } from "@/lib/dates";
import type { AnalyticsSummary } from "@/lib/types";

interface AnalyticsPanelProps {
  analytics: AnalyticsSummary | null;
  loading?: boolean;
  onSelectDate: (isoDate: string) => void;
}

export function AnalyticsPanel({
  analytics,
  loading = false,
  onSelectDate,
}: AnalyticsPanelProps) {
  if (loading && !analytics) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#0e1219] p-8 text-center text-xs text-zinc-400">
        Loading 14-day performance analytics...
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#0e1219] p-8 text-center text-xs text-zinc-400">
        Analytics unavailable while backend is offline.
      </div>
    );
  }

  const maxPosScore = Math.max(
    100,
    ...analytics.trend.map((d) => Math.max(0, d.net_points)),
  );
  const maxProtein = Math.max(
    160,
    ...analytics.trend.map((d) => Math.max(d.protein_g, d.protein_target_g)),
  );

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <BarChart3 className="h-3.5 w-3.5 text-emerald-400" />
            Avg Daily Score
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {analytics.average_score}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Dumbbell className="h-3.5 w-3.5 text-sky-400" />
            Gym Adherence
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {analytics.gym_adherence_pct}%
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Flame className="h-3.5 w-3.5 text-violet-400" />
            Protein Hit Days
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {analytics.protein_hit_days}
            <span className="text-sm font-normal text-zinc-500">
              /{analytics.days}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Award className="h-3.5 w-3.5 text-amber-400" />
            Perfect 100s
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {analytics.perfect_days}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 14-Day Score Chart */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                {analytics.days}-Day Net Points Trend
              </h3>
              <p className="text-xs text-zinc-400">
                Click any day bar to inspect or edit that day
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">
              Total:{" "}
              <strong
                className={
                  analytics.total_points >= 0
                    ? "text-emerald-400"
                    : "text-rose-400"
                }
              >
                {analytics.total_points} pts
              </strong>
            </span>
          </div>

          <div className="grid h-44 grid-cols-14 items-end gap-1.5 border-b border-zinc-800 pb-2">
            {analytics.trend.map((day) => {
              const { dayNumber } = formatShortDay(day.log_date);
              const isNegative = day.net_points < 0;
              const pct = isNegative
                ? Math.min(100, Math.max(18, Math.abs(day.net_points) / 10))
                : Math.min(100, (day.net_points / maxPosScore) * 100);
              return (
                <button
                  key={day.log_date}
                  type="button"
                  onClick={() => onSelectDate(day.log_date)}
                  title={`${day.log_date} · ${day.muscle_group} · ${day.net_points} pts`}
                  className="group flex h-full flex-col items-center justify-end gap-1"
                >
                  <span className="font-mono text-[9px] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100">
                    {day.net_points}
                  </span>
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      isNegative
                        ? "bg-rose-500/80 group-hover:bg-rose-400"
                        : day.perfect_protocol
                          ? "bg-emerald-400 group-hover:bg-emerald-300"
                          : day.net_points > 0
                            ? "bg-sky-500/80 group-hover:bg-sky-400"
                            : "bg-zinc-800 group-hover:bg-zinc-700"
                    }`}
                    style={{ height: `${Math.max(4, pct)}%` }}
                  />
                  <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                    {dayNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Protein Trend Chart */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Daily Protein Intake (g)
              </h3>
              <p className="text-xs text-zinc-400">
                Emerald bars hit your daily protein goal
              </p>
            </div>
          </div>

          <div className="grid h-44 grid-cols-14 items-end gap-1.5 border-b border-zinc-800 pb-2">
            {analytics.trend.map((day) => {
              const { dayNumber } = formatShortDay(day.log_date);
              const pct =
                maxProtein > 0
                  ? Math.min(100, (day.protein_g / maxProtein) * 100)
                  : 0;
              const hit = day.protein_g >= day.protein_target_g;
              return (
                <button
                  key={day.log_date}
                  type="button"
                  onClick={() => onSelectDate(day.log_date)}
                  title={`${day.log_date} · ${day.protein_g}g / ${day.protein_target_g}g protein`}
                  className="group flex h-full flex-col items-center justify-end gap-1"
                >
                  <span className="font-mono text-[9px] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100">
                    {Math.round(day.protein_g)}g
                  </span>
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      hit
                        ? "bg-emerald-400 group-hover:bg-emerald-300"
                        : day.protein_g > 0
                          ? "bg-violet-500/80 group-hover:bg-violet-400"
                          : "bg-zinc-800 group-hover:bg-zinc-700"
                    }`}
                    style={{ height: `${Math.max(4, pct)}%` }}
                  />
                  <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                    {dayNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Ledger Events */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-zinc-100">
            Recent Habit &amp; Penalty Ledger
          </h3>
        </div>

        {analytics.recent_events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 py-5 text-center text-xs text-zinc-500">
            No habit or penalty transactions recorded yet.
          </p>
        ) : (
          <div className="space-y-1.5">
            {analytics.recent_events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectDate(ev.log_date)}
                    className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-zinc-300 hover:bg-zinc-700"
                  >
                    {ev.log_date}
                  </button>
                  <span className="font-medium text-zinc-100">{ev.title}</span>
                  {ev.note ? (
                    <span className="text-zinc-400">· {ev.note}</span>
                  ) : null}
                </div>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    ev.points >= 0 ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {ev.points > 0 ? `+${ev.points}` : ev.points} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
