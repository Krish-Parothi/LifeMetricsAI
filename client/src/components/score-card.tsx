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
    <section className="relative overflow-hidden rounded-[28px] border border-[#dfd2c3] bg-[#efe6dc] p-6">
      {/* Subtle organic curved line accent (inspired by editorial reference) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 180"
        fill="none"
        className="pointer-events-none absolute -top-6 right-0 h-52 w-auto opacity-30"
      >
        <path
          d="M40 160 C 160 10, 260 220, 390 80 C 470 -5, 530 130, 620 40"
          stroke="#432818"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#fdfaf6]/80 shadow-sm">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <title>Daily protocol score progress</title>
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="#dfd2c3"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="#4d6b18"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute flex flex-col items-center leading-none">
              <span className="font-mono text-lg font-bold tabular-nums text-[#2b1d14]">
                {score.protocol_points}
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-[#725d4e]">
                / {score.protocol_max_points}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <span className="inline-flex items-center rounded-full border border-[#c9b9a6] bg-[#fdfaf6]/70 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#6d5748]">
              Daily Protocol
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight text-[#2b1d14]">
                Daily Score
              </h2>
              {score.perfect_protocol ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#4d6b18] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3" />
                  Perfect Day
                </span>
              ) : null}
            </div>
            <p className="font-mono text-xs text-[#6d5748] tabular-nums">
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

        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-[#432818] px-5 py-3 text-right text-[#f9f5ef] shadow-sm">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#d9cab8]">
              Net Today
            </span>
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                score.net_points < 0 ? "text-[#fca5a5]" : "text-[#f9f5ef]"
              }`}
            >
              {score.net_points > 0 ? `+${score.net_points}` : score.net_points}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowBreakdown((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#c9b9a6] bg-[#fdfaf6]/85 px-4 py-2 text-xs font-semibold text-[#432818] transition-colors hover:bg-white"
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
        <div className="relative mt-5 grid grid-cols-1 gap-2 border-t border-[#dfd2c3] pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {score.items.map((item) => {
            const isPenalty = item.status === "penalty" || item.points < 0;
            const isEarned = item.status === "earned" && item.points > 0;
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs ${
                  isPenalty
                    ? "border-[#e7b4ae] bg-[#fdf0ee] text-[#8a2319]"
                    : isEarned
                      ? "border-[#c7dfb4] bg-[#eaf6e1] text-[#2d4310]"
                      : "border-[#dfd2c3] bg-[#fdfaf6]/80 text-[#6d5748]"
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  {isPenalty ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b42318]" />
                  ) : isEarned ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4d6b18]" />
                  ) : (
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9c8776]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{item.label}</p>
                    {item.detail ? (
                      <p className="truncate text-[11px] opacity-75">
                        {item.detail}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono font-bold tabular-nums">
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
                      className="rounded-full p-1 opacity-60 hover:bg-black/5 hover:opacity-100 disabled:opacity-30"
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
