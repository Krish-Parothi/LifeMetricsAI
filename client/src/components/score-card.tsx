"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { DailyScore } from "@/lib/types";

interface ScoreCardProps {
  score: DailyScore;
  onDeleteEvent: (eventId: number) => void;
  busy?: boolean;
}

export function ScoreCard({
  score,
  onDeleteEvent,
  busy = false,
}: ScoreCardProps) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const ratio =
    score.protocol_max_points > 0
      ? Math.min(
          1,
          Math.max(0, score.protocol_points / score.protocol_max_points),
        )
      : 0;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - ratio);

  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-[#0e1219] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
            <svg className="h-[76px] w-[76px] -rotate-90" viewBox="0 0 80 80">
              <title>Daily protocol score progress</title>
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                className="text-zinc-800"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="url(#protocolGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-500 ease-out"
              />
              <defs>
                <linearGradient
                  id="protocolGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute flex flex-col items-center leading-none">
              <span className="font-mono text-lg font-bold tabular-nums text-zinc-100">
                {score.protocol_points}
              </span>
              <span className="mt-0.5 text-[10px] text-zinc-500">
                / {score.protocol_max_points}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-zinc-100">
                Daily Score
              </h2>
              {score.perfect_protocol ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  Perfect Day
                </span>
              ) : null}
            </div>
            <p className="font-mono text-xs text-zinc-400 tabular-nums">
              Protocol +{score.protocol_points}
              {score.auto_penalty_points < 0
                ? ` · Penalties ${score.auto_penalty_points}`
                : ""}
              {score.habit_points !== 0
                ? ` · Habits ${score.habit_points > 0 ? `+${score.habit_points}` : score.habit_points}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="block text-[11px] text-zinc-500">Net Today</span>
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                score.net_points > 0
                  ? "text-emerald-400"
                  : score.net_points < 0
                    ? "text-rose-400"
                    : "text-zinc-200"
              }`}
            >
              {score.net_points > 0 ? `+${score.net_points}` : score.net_points}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowBreakdown((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-900"
          >
            Details
            {showBreakdown ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {showBreakdown ? (
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-zinc-800/70 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {score.items.map((item) => {
            const isPenalty = item.status === "penalty" || item.points < 0;
            const isEarned = item.status === "earned" && item.points > 0;
            const isPartial = item.status === "partial";
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
                  isPenalty
                    ? "border-rose-500/30 bg-rose-500/10"
                    : isEarned
                      ? "border-emerald-500/25 bg-emerald-500/8"
                      : isPartial
                        ? "border-sky-500/25 bg-sky-500/8"
                        : "border-zinc-800/80 bg-zinc-900/40"
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  {isPenalty ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  ) : isEarned ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-200">
                      {item.label}
                    </p>
                    {item.detail ? (
                      <p className="truncate text-[11px] text-zinc-400">
                        {item.detail}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      isPenalty
                        ? "text-rose-300"
                        : isEarned
                          ? "text-emerald-300"
                          : isPartial
                            ? "text-sky-300"
                            : "text-zinc-400"
                    }`}
                  >
                    {item.points > 0 ? `+${item.points}` : item.points}
                    {item.max_points !== null && item.points >= 0
                      ? `/${item.max_points}`
                      : ""}
                  </span>
                  {item.event_id !== null ? (
                    <button
                      type="button"
                      aria-label={`Delete ${item.label}`}
                      disabled={busy}
                      onClick={() => {
                        if (item.event_id !== null) {
                          onDeleteEvent(item.event_id);
                        }
                      }}
                      className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
