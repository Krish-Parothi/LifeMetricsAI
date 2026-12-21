import { BackendStatus } from "@/components/backend-status";

const stackCards = [
  {
    name: "Next.js 16 + React Compiler",
    detail:
      "Turbopack bundler, Cache Components, partial prefetching, and automatic memoization.",
  },
  {
    name: "TypeScript + Biome",
    detail:
      "Strict static typing with Rust-powered linting and formatting in milliseconds.",
  },
  {
    name: "FastAPI + Granian + winloop",
    detail:
      "Rust Hyper/Tokio ASGI server, libuv event loop on Windows, and Pydantic v2 Rust JSON serialization.",
  },
] as const;

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="space-y-3">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
          LifeMetricsAI Stack
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Low-latency Next.js client &amp; uv Python backend
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Static-shell first UI paired with zero-preflight{" "}
          <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
            /api/*
          </code>{" "}
          rewrites to a Rust-backed ASGI FastAPI server.
        </p>
      </header>

      <BackendStatus />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stackCards.map((card) => (
          <article
            key={card.name}
            className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <h2 className="text-sm font-semibold">{card.name}</h2>
            <p className="mt-2 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
              {card.detail}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
