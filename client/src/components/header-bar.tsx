"use client";

import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  ShieldCheck,
  Sparkles,
  Trophy,
  Utensils,
} from "lucide-react";
import {
  formatReadableDate,
  formatShortDay,
  getWeekStrip,
  shiftIsoDate,
} from "@/lib/dates";

export type AppTab =
  | "today"
  | "splits"
  | "nutrition"
  | "discipline"
  | "analytics";

interface HeaderBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  selectedDate: string;
  todayDate: string;
  onSelectDate: (isoDate: string) => void;
  totalPoints: number;
  gymStreak: number;
  cleanStreak: number;
  latencyMs: number | null;
}

const NAV_TABS: ReadonlyArray<{
  id: AppTab;
  label: string;
  icon: typeof Activity;
}> = [
  { id: "today", label: "Today", icon: Activity },
  { id: "splits", label: "Workout & Split", icon: Dumbbell },
  { id: "nutrition", label: "Diet & Macros", icon: Utensils },
  { id: "discipline", label: "Discipline & Rules", icon: Sparkles },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export function HeaderBar({
  activeTab,
  onSelectTab,
  selectedDate,
  todayDate,
  onSelectDate,
  totalPoints,
  gymStreak,
  cleanStreak,
  latencyMs,
}: HeaderBarProps) {
  const weekDays = selectedDate ? getWeekStrip(selectedDate) : [];
  const today = todayDate;
  const isToday = Boolean(selectedDate && today && selectedDate === today);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#07090d]/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-zinc-950 shadow-lg shadow-emerald-500/20">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-zinc-100">
                  LifeMetricsAI
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {latencyMs !== null ? `${latencyMs.toFixed(1)}ms` : "Live"}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Daily Gym, Nutrition &amp; Discipline Ledger
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-zinc-400">Balance</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  totalPoints >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {totalPoints >= 0 ? `+${totalPoints}` : totalPoints} pts
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs">
              <Flame className="h-3.5 w-3.5 text-sky-400" />
              <span className="text-zinc-400">Gym</span>
              <span className="font-mono font-semibold tabular-nums text-zinc-100">
                {gymStreak}d
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-zinc-400">Clean</span>
              <span className="font-mono font-semibold tabular-nums text-zinc-100">
                {cleanStreak}d
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav
            aria-label="Primary sections"
            className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "bg-zinc-100 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-0.5">
              <button
                type="button"
                aria-label="Previous day"
                disabled={!selectedDate}
                onClick={() =>
                  selectedDate && onSelectDate(shiftIsoDate(selectedDate, -1))
                }
                className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-center gap-1.5 px-2.5 text-xs font-medium text-zinc-200">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-400" />
                <span className="tabular-nums">
                  {selectedDate
                    ? formatReadableDate(selectedDate)
                    : "Loading..."}
                </span>
              </div>
              <button
                type="button"
                aria-label="Next day"
                disabled={!selectedDate}
                onClick={() =>
                  selectedDate && onSelectDate(shiftIsoDate(selectedDate, 1))
                }
                className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {!isToday ? (
              <button
                type="button"
                onClick={() => onSelectDate(today)}
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                Jump Today
              </button>
            ) : null}

            <div className="hidden items-center gap-1 sm:flex">
              {weekDays.map((dayIso) => {
                const { dayLabel, dayNumber } = formatShortDay(dayIso);
                const selected = dayIso === selectedDate;
                const isDayToday = dayIso === today;
                return (
                  <button
                    key={dayIso}
                    type="button"
                    onClick={() => onSelectDate(dayIso)}
                    className={`flex flex-col items-center rounded-xl px-2 py-1 text-[11px] transition-all ${
                      selected
                        ? "bg-emerald-500 text-zinc-950 font-semibold shadow-sm shadow-emerald-500/25"
                        : isDayToday
                          ? "border border-emerald-500/40 bg-zinc-900 text-emerald-300"
                          : "bg-zinc-900/60 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                    }`}
                  >
                    <span className="text-[10px] leading-tight">
                      {dayLabel}
                    </span>
                    <span className="font-mono leading-tight tabular-nums">
                      {dayNumber}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
