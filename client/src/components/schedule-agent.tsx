"use client";

import { Bot, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ChatMessage {
  id: number;
  role: "assistant" | "user";
  text: string;
  preview?: boolean;
}

const SUGGESTIONS: ReadonlyArray<{ label: string; solid?: boolean }> = [
  { label: "Swap Monday to Back", solid: true },
  { label: "Add 1 set to Bench Press" },
  { label: "Move Legs to Friday" },
  { label: "Log +30g Whey Shake", solid: true },
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 1,
    role: "assistant",
    text: "Tell me any change you want in your weekly schedule, workouts, or daily meals.",
  },
];

export function ScheduleAgent() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const nextIdRef = useRef(2);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open]);

  function sendPrompt(rawText: string) {
    const text = rawText.trim();
    if (!text) {
      return;
    }
    const userId = nextIdRef.current++;
    const replyId = nextIdRef.current++;
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text },
      {
        id: replyId,
        role: "assistant",
        text: `Got it: "${text}". Schedule actions will run automatically once the agent backend is connected.`,
        preview: true,
      },
    ]);
    setInput("");
    window.requestAnimationFrame(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  }

  return (
    <div className="fixed right-6 bottom-6 z-40 flex flex-col items-end gap-3">
      {/* Chat Panel */}
      {open ? (
        <section
          role="dialog"
          aria-label="Schedule Agent"
          className="flex h-[460px] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[28px] border border-[#d6c8b6] bg-[#f6f1ea] shadow-2xl shadow-[#2b1d14]/20"
        >
          {/* Espresso Header */}
          <div className="relative overflow-hidden bg-[#432818] px-5 py-4 text-[#f9f5ef]">
            <svg
              aria-hidden="true"
              viewBox="0 0 280 90"
              fill="none"
              className="pointer-events-none absolute -top-3 right-0 h-24 w-auto opacity-20"
            >
              <path
                d="M10 80 C 80 0, 160 100, 270 15"
                stroke="#f9f5ef"
                strokeWidth="1.2"
              />
            </svg>
            <div className="relative flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eaf6e1] text-[#3a5211]">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold leading-tight">
                    Schedule Agent
                  </h2>
                  <p className="text-[11px] text-[#d9cab8]">
                    Design preview · Ready to wire
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Schedule Agent"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-[#d9cab8] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            data-lenis-prevent
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
                    msg.role === "user"
                      ? "rounded-br-md bg-[#432818] text-[#f9f5ef]"
                      : "rounded-bl-md border border-[#dfd2c3] bg-[#fdfaf6] text-[#2b1d14]"
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.preview ? (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#eaf6e1] px-2 py-0.5 text-[10px] font-semibold text-[#4d6b18]">
                      <Sparkles className="h-2.5 w-2.5" />
                      UI Preview
                    </span>
                  ) : null}
                </div>
              </div>
            ))}

            {/* Quick Suggestion Pills */}
            {messages.length <= 2 ? (
              <div className="pt-1">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#7a6554]">
                  Try asking
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => sendPrompt(item.label)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition-transform hover:-translate-y-0.5 ${
                        item.solid
                          ? "bg-[#4d6b18] text-white hover:bg-[#3a5211]"
                          : "border border-[#cbb9a4] bg-[#fdfaf6] text-[#432818] hover:bg-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="flex items-center gap-2 border-t border-[#dfd2c3] bg-[#efe6dc]/90 px-3.5 py-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask to update your schedule..."
              className="flex-1 rounded-full border border-[#d5c6b4] bg-white px-4 py-2 text-xs text-[#2b1d14] placeholder:text-[#9c8776] outline-none focus:border-[#4d6b18]"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={!input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4d6b18] text-white transition-colors hover:bg-[#3a5211] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      ) : null}

      {/* Floating Circle Bot Trigger */}
      <div className="relative flex h-14 w-14 items-center justify-center">
        {!open ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-[#b08968]/40 [animation-duration:2.2s]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 rounded-full border border-[#c8a888]/60 animate-pulse"
            />
          </>
        ) : null}
        <button
          type="button"
          aria-label={open ? "Close Schedule Agent" : "Open Schedule Agent"}
          onClick={() => setOpen((prev) => !prev)}
          className="group relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-[#432818] text-[#f9f5ef] shadow-xl shadow-[#2b1d14]/25 ring-1 ring-[#634029]/40 transition-all duration-200 hover:scale-105 hover:bg-[#2b1a10] active:scale-95"
        >
          {open ? (
            <X className="h-5 w-5 transition-transform duration-200" />
          ) : (
            <Bot className="h-6 w-6 transition-transform duration-200 group-hover:rotate-6" />
          )}
        </button>
      </div>
    </div>
  );
}
