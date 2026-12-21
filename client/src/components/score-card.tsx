"use client";

import { ChevronDown, ChevronUp, Sparkles, Trash2 } from "lucide-react";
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
  const [expanded, setExpanded] = useState(false);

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
    <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-4 shadow-lg shadow-black/25">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <title>Daily score progress</title>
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
                stroke="#10b981"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute text-center">
              <span className="font-mono text-lg font-bold tabular-nums text-zinc-100">
                {score.protocol_points}
              </span>
              <span className="block text-[9px] text-zinc-500">/100</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-100">
                Today&apos;s Score
              </h2>
              {score.perfect_protocol ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  100/100
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              Gym + Warm-up + Sets + Protein ={" "}
              <span className="text-emerald-400">+100 pts</span> · Missed item{" "}
              <span className="text-rose-400">-5</span> · Skip gym{" "}
              <span className="text-rose-400">-50</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
              Net Today
            </span>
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
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            Details
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {expanded ? (
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-zinc-800/80 pt-3 sm:grid-cols-2 lg:grid-cols-3">
          {score.items.map((item) => {
            const isPenalty = item.status === "penalty" || item.points < 0;
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  isPenalty
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                    : item.points > 0
                      ? "border-emerald-500/25 bg-emerald-500/8 text-zinc-200"
                      : "border-zinc-800 bg-zinc-900/50 text-zinc-400"
                }`}
              >
                <span className="truncate">{item.label}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono font-semibold tabular-nums">
                    {item.points > 0 ? `+${item.points}` : item.points}
                  </span>
                  {item.event_id !== null ? (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Remove ${item.label}`}
                      onClick={() => {
                        if (item.event_id !== null) {
                          onDeleteEvent(item.event_id);
                        }
                      }}
                      className="rounded p-0.5 text-zinc-400 hover:text-rose-400"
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
