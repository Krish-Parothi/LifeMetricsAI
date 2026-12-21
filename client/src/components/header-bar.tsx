"use client";

import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Trophy,
} from "lucide-react";
import { formatReadableDate, shiftIsoDate } from "@/lib/dates";

export type AppTab = "today" | "splits" | "progress";

interface HeaderBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  selectedDate: string;
  todayDate: string;
  onSelectDate: (isoDate: string) => void;
  totalPoints: number;
  gymStreak: number;
  cleanStreak: number;
}

const NAV_TABS: ReadonlyArray<{
  id: AppTab;
  label: string;
  icon: typeof Activity;
}> = [
  { id: "today", label: "Today", icon: Activity },
  { id: "splits", label: "Weekly Split", icon: Dumbbell },
  { id: "progress", label: "Progress", icon: BarChart3 },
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
}: HeaderBarProps) {
  const isToday = Boolean(
    selectedDate && todayDate && selectedDate === todayDate,
  );

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#07090d]/90 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-zinc-950">
            <Dumbbell className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-zinc-100">
            LifeMetrics
          </span>

          <nav
            aria-label="Primary sections"
            className="ml-2 flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/70 p-0.5"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-zinc-100 text-zinc-950"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-0.5">
            <button
              type="button"
              aria-label="Previous day"
              disabled={!selectedDate}
              onClick={() =>
                selectedDate && onSelectDate(shiftIsoDate(selectedDate, -1))
              }
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-xs font-medium tabular-nums text-zinc-200">
              {selectedDate ? formatReadableDate(selectedDate) : "Loading..."}
            </span>
            <button
              type="button"
              aria-label="Next day"
              disabled={!selectedDate}
              onClick={() =>
                selectedDate && onSelectDate(shiftIsoDate(selectedDate, 1))
              }
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {!isToday && todayDate ? (
            <button
              type="button"
              onClick={() => onSelectDate(todayDate)}
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
            >
              Today
            </button>
          ) : null}

          <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span
              className={`font-mono font-semibold tabular-nums ${
                totalPoints >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {totalPoints >= 0 ? `+${totalPoints}` : totalPoints}
            </span>
          </div>

          <div
            className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs"
            title={`Gym streak: ${gymStreak}d · Clean streak: ${cleanStreak}d`}
          >
            <Flame className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-mono font-semibold tabular-nums text-zinc-200">
              {gymStreak}d
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
