"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchHealth,
  fetchRuntimeInfo,
  type PingResponse,
  pingBackend,
  type RuntimeInfoResponse,
} from "@/lib/api";

interface TelemetryState {
  status: "checking" | "online" | "offline";
  info: RuntimeInfoResponse | null;
  lastPing: {
    response: PingResponse;
    roundTripMs: number;
    serverTimingMs: number | null;
  } | null;
  error: string | null;
}

export function BackendStatus() {
  const [state, setState] = useState<TelemetryState>({
    status: "checking",
    info: null,
    lastPing: null,
    error: null,
  });
  const [pinging, setPinging] = useState(false);

  const checkConnection = useCallback(async (signal?: AbortSignal) => {
    try {
      const [, infoResult] = await Promise.all([
        fetchHealth(signal),
        fetchRuntimeInfo(signal),
      ]);
      setState((prev) => ({
        ...prev,
        status: "online",
        info: infoResult.data,
        error: null,
      }));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setState((prev) => ({
        ...prev,
        status: "offline",
        error: "Start the Python backend to measure live latency.",
      }));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkConnection(controller.signal);
    return () => controller.abort();
  }, [checkConnection]);

  async function handlePing() {
    setPinging(true);
    try {
      const result = await pingBackend({
        client_sent_at_ms: Date.now(),
        payload: "lifemetrics-ping",
      });
      setState((prev) => ({
        ...prev,
        status: "online",
        lastPing: {
          response: result.data,
          roundTripMs: result.roundTripMs,
          serverTimingMs: result.serverTimingMs,
        },
        error: null,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        status: "offline",
        error: "Backend unreachable on /api/v1/ping.",
      }));
    } finally {
      setPinging(false);
    }
  }

  const badgeTone =
    state.status === "online"
      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
      : state.status === "offline"
        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
        : "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30";

  return (
    <section className="w-full rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${badgeTone}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                state.status === "online"
                  ? "bg-emerald-500"
                  : state.status === "offline"
                    ? "bg-amber-500"
                    : "bg-zinc-400"
              }`}
            />
            API {state.status}
          </span>
          {state.info ? (
            <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {state.info.asgi_server} · {state.info.json_engine} · Python{" "}
              {state.info.python_version}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void checkConnection()}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handlePing()}
            disabled={pinging}
            className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {pinging ? "Pinging..." : "Benchmark Ping"}
          </button>
        </div>
      </div>

      {state.lastPing ? (
        <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900">
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">
              Round-trip
            </dt>
            <dd className="mt-1 font-mono text-lg font-semibold">
              {state.lastPing.roundTripMs.toFixed(2)} ms
            </dd>
          </div>
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900">
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">
              Server-Timing
            </dt>
            <dd className="mt-1 font-mono text-lg font-semibold">
              {state.lastPing.serverTimingMs !== null
                ? `${state.lastPing.serverTimingMs.toFixed(3)} ms`
                : "n/a"}
            </dd>
          </div>
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900">
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">
              Handler work
            </dt>
            <dd className="mt-1 font-mono text-lg font-semibold">
              {state.lastPing.response.server_processing_us} µs
            </dd>
          </div>
        </dl>
      ) : null}

      {state.error ? (
        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          {state.error}{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono dark:bg-zinc-900">
            uv --directory server run server-dev
          </code>
        </p>
      ) : null}
    </section>
  );
}
