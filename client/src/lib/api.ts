export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  timestamp_ms: number;
}

export interface RuntimeInfoResponse {
  service: string;
  version: string;
  environment: string;
  python_version: string;
  asgi_server: string;
  event_loop: string;
  json_engine: string;
}

export interface PingRequest {
  client_sent_at_ms?: number;
  payload?: string;
}

export interface PingResponse {
  ok: boolean;
  server_received_at_ms: number;
  client_sent_at_ms: number | null;
  server_processing_us: number;
  echo: string | null;
}

export interface TimedApiResult<T> {
  data: T;
  roundTripMs: number;
  serverTimingMs: number | null;
}

function parseServerTimingMs(header: string | null): number | null {
  if (!header) {
    return null;
  }
  const match = /dur=([0-9.]+)/.exec(header);
  if (!match?.[1]) {
    return null;
  }
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<TimedApiResult<T>> {
  const startedAt = performance.now();
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }

  const data = (await response.json()) as T;
  return {
    data,
    roundTripMs: performance.now() - startedAt,
    serverTimingMs: parseServerTimingMs(response.headers.get("server-timing")),
  };
}

export function fetchHealth(signal?: AbortSignal) {
  return apiRequest<HealthResponse>("/api/health", { method: "GET", signal });
}

export function fetchRuntimeInfo(signal?: AbortSignal) {
  return apiRequest<RuntimeInfoResponse>("/api/v1/info", {
    method: "GET",
    signal,
  });
}

export function pingBackend(payload: PingRequest, signal?: AbortSignal) {
  return apiRequest<PingResponse>("/api/v1/ping", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
}
