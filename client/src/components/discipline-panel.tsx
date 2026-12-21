"use client";

import {
  AlertOctagon,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { HabitEvent, PointRule } from "@/lib/types";

interface DisciplinePanelProps {
  rules: PointRule[];
  events: HabitEvent[];
  onLogEvent: (payload: {
    rule_id?: number;
    slug?: string;
    title?: string;
    points?: number;
    note?: string;
  }) => Promise<void>;
  onDeleteEvent: (eventId: number) => Promise<void>;
  onCreateRule: (payload: {
    title: string;
    description?: string;
    category: "habit" | "penalty";
    points: number;
  }) => Promise<void>;
  onUpdateRule: (
    ruleId: number,
    payload: { points?: number; active?: boolean },
  ) => Promise<void>;
}

export function DisciplinePanel({
  rules,
  events,
  onLogEvent,
  onDeleteEvent,
  onCreateRule,
  onUpdateRule,
}: DisciplinePanelProps) {
  const [confirmRule, setConfirmRule] = useState<PointRule | null>(null);
  const [confirmNote, setConfirmNote] = useState("");

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState<"habit" | "penalty">("habit");
  const [newPoints, setNewPoints] = useState(15);

  const positiveRules = rules.filter(
    (r) => r.active && r.category === "habit" && r.points >= 0,
  );
  const penaltyRules = rules.filter(
    (r) => r.active && (r.category === "penalty" || r.points < 0),
  );
  const protocolRules = rules.filter((r) => r.category === "protocol");

  async function triggerRule(rule: PointRule) {
    if (rule.points <= -100) {
      setConfirmRule(rule);
      setConfirmNote("");
      return;
    }
    await onLogEvent({ rule_id: rule.id });
  }

  async function handleConfirmPenalty() {
    if (!confirmRule) {
      return;
    }
    await onLogEvent({
      rule_id: confirmRule.id,
      note: confirmNote.trim(),
    });
    setConfirmRule(null);
    setConfirmNote("");
  }

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) {
      return;
    }
    await onCreateRule({
      title: newTitle.trim(),
      description: newDesc.trim(),
      category: newCategory,
      points:
        newCategory === "penalty" ? -Math.abs(newPoints) : Math.abs(newPoints),
    });
    setNewTitle("");
    setNewDesc("");
    setNewPoints(15);
  }

  return (
    <div className="space-y-5">
      {confirmRule ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0e1219] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <AlertOctagon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  Confirm {confirmRule.title}
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  This will log{" "}
                  <span className="font-mono font-semibold text-rose-400">
                    {confirmRule.points} pts
                  </span>{" "}
                  for the selected day and reset your active clean streak.
                </p>
              </div>
            </div>

            <input
              type="text"
              value={confirmNote}
              onChange={(e) => setConfirmNote(e.target.value)}
              placeholder="Optional trigger note or lesson learned..."
              className="mt-4 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-rose-400"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRule(null)}
                className="rounded-xl border border-zinc-800 px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmPenalty()}
                className="rounded-xl bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-rose-400"
              >
                Log {confirmRule.points} pts
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Positive Habits */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Discipline Wins &amp; Daily Habits
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {positiveRules.map((rule) => (
              <button
                key={rule.id}
                type="button"
                onClick={() => void triggerRule(rule)}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-left transition-all hover:border-emerald-500/40 hover:bg-emerald-500/10"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-100">
                    {rule.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {rule.description}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2 py-1 font-mono text-xs font-semibold tabular-nums text-emerald-300">
                  +{rule.points}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Penalties Console */}
        <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Accountability Penalties
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {penaltyRules
              .filter((r) => r.slug !== "missed_gym")
              .map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => void triggerRule(rule)}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                    rule.points <= -100
                      ? "border-rose-500/35 bg-rose-500/10 hover:border-rose-400 hover:bg-rose-500/15"
                      : "border-zinc-800 bg-zinc-900/60 hover:border-rose-500/40 hover:bg-rose-500/10"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-zinc-100">
                      {rule.title}
                    </p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {rule.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-rose-500/15 px-2 py-1 font-mono text-xs font-semibold tabular-nums text-rose-300">
                    {rule.points}
                  </span>
                </button>
              ))}
          </div>
        </section>
      </div>

      {/* Logged Events Today */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
        <h3 className="mb-3 text-sm font-semibold text-zinc-100">
          Logged Habit &amp; Penalty Events ({events.length})
        </h3>
        {events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 py-4 text-center text-xs text-zinc-500">
            No extra habit or penalty events logged on this date yet.
          </p>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-zinc-100">{ev.title}</span>
                  {ev.note ? (
                    <span className="ml-2 text-zinc-400">· {ev.note}</span>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      ev.points >= 0 ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {ev.points > 0 ? `+${ev.points}` : ev.points} pts
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${ev.title}`}
                    onClick={() => void onDeleteEvent(ev.id)}
                    className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Rulebook Editor & Custom Rule Creator */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#0e1219] p-5">
        <h3 className="text-sm font-semibold text-zinc-100">
          Scoring Rulebook &amp; Custom Rules
        </h3>
        <p className="mt-1 text-xs text-zinc-400">
          Customize how many points each pillar or habit awards/deducts, or add
          your own daily rules.
        </p>

        <form
          onSubmit={(e) => void handleCreateRule(e)}
          className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 sm:grid-cols-6"
        >
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Custom rule title"
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-emerald-400 sm:col-span-2"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Description"
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-emerald-400 sm:col-span-2"
          />
          <div className="flex gap-1.5">
            <select
              aria-label="Rule category"
              value={newCategory}
              onChange={(e) =>
                setNewCategory(e.target.value as "habit" | "penalty")
              }
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
            >
              <option value="habit">Reward (+)</option>
              <option value="penalty">Penalty (-)</option>
            </select>
            <input
              type="number"
              min={1}
              max={5000}
              value={Math.abs(newPoints)}
              onChange={(e) =>
                setNewPoints(Number.parseInt(e.target.value, 10) || 1)
              }
              aria-label="Points amount"
              className="w-20 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-100"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Rule
          </button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[...protocolRules, ...positiveRules, ...penaltyRules].map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-zinc-200">
                  {rule.title}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  {rule.category}
                </p>
              </div>
              <input
                type="number"
                aria-label={`Points for ${rule.title}`}
                defaultValue={rule.points}
                onBlur={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (!Number.isNaN(val) && val !== rule.points) {
                    void onUpdateRule(rule.id, { points: val });
                  }
                }}
                className={`w-20 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-right font-mono text-xs font-semibold tabular-nums outline-none focus:border-sky-400 ${
                  rule.points >= 0 ? "text-emerald-300" : "text-rose-300"
                }`}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
