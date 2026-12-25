"use client";

import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Trophy,
  Utensils,
} from "lucide-react";
import { formatReadableDate, shiftIsoDate } from "@/lib/dates";

export type AppTab = "today" | "splits" | "nutrition";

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
  { id: "splits", label: "Workout", icon: Dumbbell },
  { id: "nutrition", label: "Diet", icon: Utensils },
];

export function HeaderBar({
  activeTab,
  onSelectTab,
  selectedDate,
  todayDate,
  onSelectDate,
  totalPoints,
  gymStreak,
}: HeaderBarProps) {
  const isToday = Boolean(
    selectedDate && todayDate && selectedDate === todayDate,
  );

  return (
    <header className="sticky top-0 z-30 border-b border-[#dfd2c3]/80 bg-[#f6f1ea]/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6 md:flex-row md:items-center md:justify-between">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#432818] text-[#f9f5ef] shadow-sm">
            <Dumbbell className="h-4 w-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-[#2b1d14]">
            LifeMetrics
          </span>
        </div>

        {/* Clean Center Pill Navigation */}
        <nav
          aria-label="Primary sections"
          className="inline-flex w-fit items-center gap-1 rounded-full border border-[#dfd2c3] bg-[#fdfaf6]/80 p-1"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-[#432818] text-[#f9f5ef] shadow-sm"
                    : "text-[#6d5748] hover:bg-[#efe6dc] hover:text-[#2b1d14]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Date & Stats */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-full border border-[#dfd2c3] bg-[#fdfaf6]/90 p-0.5">
            <button
              type="button"
              aria-label="Previous day"
              disabled={!selectedDate}
              onClick={() =>
                selectedDate && onSelectDate(shiftIsoDate(selectedDate, -1))
              }
              className="rounded-full p-1.5 text-[#6d5748] transition-colors hover:bg-[#efe6dc] hover:text-[#2b1d14] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2.5 text-xs font-semibold tabular-nums text-[#2b1d14]">
              {selectedDate ? formatReadableDate(selectedDate) : "..."}
            </span>
            <button
              type="button"
              aria-label="Next day"
              disabled={!selectedDate}
              onClick={() =>
                selectedDate && onSelectDate(shiftIsoDate(selectedDate, 1))
              }
              className="rounded-full p-1.5 text-[#6d5748] transition-colors hover:bg-[#efe6dc] hover:text-[#2b1d14] disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {!isToday && todayDate ? (
            <button
              type="button"
              onClick={() => onSelectDate(todayDate)}
              className="rounded-full bg-[#4d6b18] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3a5211]"
            >
              Today
            </button>
          ) : null}

          <div className="flex items-center gap-2.5 rounded-full border border-[#dfd2c3] bg-[#efe6dc]/80 px-3 py-1.5 text-xs">
            <span
              className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                totalPoints >= 0 ? "text-[#4d6b18]" : "text-[#b42318]"
              }`}
              title="Total points balance"
            >
              <Trophy className="h-3.5 w-3.5" />
              {totalPoints >= 0 ? `+${totalPoints}` : totalPoints}
            </span>
            <span className="h-3 w-px bg-[#cfc0af]" />
            <span
              className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-[#432818]"
              title="Gym streak"
            >
              <Flame className="h-3.5 w-3.5 text-[#4d6b18]" />
              {gymStreak}d
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
