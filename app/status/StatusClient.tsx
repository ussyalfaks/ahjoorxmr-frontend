"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Clock } from "lucide-react";
import { pingHeartbeat } from "@/lib/connection";
import { publicEnv } from "@/lib/env";

type ServiceState = "operational" | "degraded" | "down" | "checking";

type Service = {
  id: string;
  name: string;
  description: string;
  url: string;
};

type ServiceResult = {
  state: ServiceState;
  latencyMs: number | null;
};

const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";
const HORIZON_MAINNET = "https://horizon.stellar.org";
const SOROBAN_TESTNET = "https://soroban-testnet.stellar.org";
const SOROBAN_MAINNET = "https://soroban.stellar.org";

function getHorizonUrl() {
  return publicEnv.stellarNetwork === "mainnet" ? HORIZON_MAINNET : HORIZON_TESTNET;
}

function getSorobanRpcUrl() {
  if (publicEnv.stellarRpcUrl) return publicEnv.stellarRpcUrl;
  return publicEnv.stellarNetwork === "mainnet" ? SOROBAN_MAINNET : SOROBAN_TESTNET;
}

async function pingUrl(url: string, timeoutMs = 5000): Promise<{ ok: boolean; latencyMs: number | null }> {
  if (typeof window === "undefined") return { ok: true, latencyMs: null };
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, latencyMs: null };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();
  try {
    const res = await fetch(url, { method: "GET", cache: "no-store", signal: controller.signal });
    const latencyMs = Math.round(performance.now() - started);
    // Any HTTP response means the service is reachable. 5xx means degraded/down.
    if (res.status >= 500) return { ok: false, latencyMs };
    return { ok: true, latencyMs };
  } catch {
    return { ok: false, latencyMs: null };
  } finally {
    window.clearTimeout(timer);
  }
}

async function pingSorobanRpc(url: string): Promise<{ ok: boolean; latencyMs: number | null }> {
  // Soroban RPC responds to JSON-RPC POST; a reachable endpoint may 4xx on GET.
  // We treat any non-network-failure response as reachable, 5xx as down.
  if (typeof window === "undefined") return { ok: true, latencyMs: null };
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, latencyMs: null };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  const started = performance.now();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
      cache: "no-store",
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - started);
    if (res.status >= 500) return { ok: false, latencyMs };
    if (!res.ok) {
      // Non-5xx (e.g. 405/400) still proves the service is reachable.
      return { ok: true, latencyMs };
    }
    const data = (await res.json().catch(() => null)) as { result?: { status?: string } } | null;
    if (data?.result?.status && data.result.status !== "healthy") {
      return { ok: false, latencyMs };
    }
    return { ok: true, latencyMs };
  } catch {
    return { ok: false, latencyMs: null };
  } finally {
    window.clearTimeout(timer);
  }
}

function stateStyles(state: ServiceState) {
  switch (state) {
    case "operational":
      return {
        label: "Operational",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900",
        icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />,
      };
    case "degraded":
      return {
        label: "Degraded",
        badge: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900",
        icon: <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />,
      };
    case "down":
      return {
        label: "Down",
        badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900",
        icon: <XCircle className="h-5 w-5 text-rose-600" aria-hidden="true" />,
      };
    default:
      return {
        label: "Checking",
        badge: "bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-900/40 dark:text-gray-300 dark:border-gray-800",
        icon: <RefreshCw className="h-5 w-5 text-gray-500 animate-spin" aria-hidden="true" />,
      };
  }
}

function overallFrom(results: Record<string, ServiceResult>): { state: ServiceState; message: string } {
  const values = Object.values(results);
  if (values.length === 0 || values.some((v) => v.state === "checking")) {
    return { state: "checking", message: "Checking service health..." };
  }
  const down = values.filter((v) => v.state === "down").length;
  const degraded = values.filter((v) => v.state === "degraded").length;
  if (down === values.length) return { state: "down", message: "All monitored services are currently unavailable." };
  if (down > 0) return { state: "degraded", message: "Some services are unavailable. We're investigating." };
  if (degraded > 0) return { state: "degraded", message: "Some services are experiencing degraded performance." };
  return { state: "operational", message: "All systems operational." };
}

export default function StatusClient() {
  const services = useMemo<Service[]>(
    () => [
      {
        id: "api",
        name: "Ahjoor API",
        description: "Core platform API used for app data and actions.",
        url: publicEnv.apiUrl ?? publicEnv.heartbeatUrl ?? "/",
      },
      {
        id: "horizon",
        name: "Stellar Horizon",
        description: "Stellar network account and transaction data.",
        url: getHorizonUrl(),
      },
      {
        id: "soroban",
        name: "Soroban RPC",
        description: "Smart contract RPC endpoint used for on-chain operations.",
        url: getSorobanRpcUrl(),
      },
    ],
    []
  );

  const [results, setResults] = useState<Record<string, ServiceResult>>(() =>
    Object.fromEntries(services.map((s) => [s.id, { state: "checking" as ServiceState, latencyMs: null }]))
  );
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const checkAll = useCallback(async () => {
    setIsRefreshing(true);
    setResults((prev) => {
      const next = { ...prev };
      for (const s of services) next[s.id] = { state: "checking", latencyMs: null };
      return next;
    });

    const checks = await Promise.all(
      services.map(async (service) => {
        let ok = false;
        let latencyMs: number | null = null;
        if (service.id === "api") {
          // Reuse connection ping helper for the API/heartbeat target.
          const started = performance.now();
          ok = await pingHeartbeat(service.url, 5000);
          latencyMs = Math.round(performance.now() - started);
          // pingHeartbeat returns false on timeout/network error; we can't distinguish degraded.
        } else if (service.id === "soroban") {
          const r = await pingSorobanRpc(service.url);
          ok = r.ok;
          latencyMs = r.latencyMs;
        } else {
          const r = await pingUrl(service.url, 5000);
          ok = r.ok;
          latencyMs = r.latencyMs;
        }

        // Simple classification: reachable = operational; slow reachable is degraded; unreachable = down.
        let state: ServiceState = ok ? "operational" : "down";
        if (ok && latencyMs !== null && latencyMs > 2500) state = "degraded";
        return { id: service.id, result: { state, latencyMs } as ServiceResult };
      })
    );

    setResults((prev) => {
      const next = { ...prev };
      for (const c of checks) next[c.id] = c.result;
      return next;
    });
    setLastChecked(new Date());
    setIsRefreshing(false);
  }, [services]);

  useEffect(() => {
    void checkAll();
    const interval = window.setInterval(() => {
      void checkAll();
    }, 30000);
    return () => window.clearInterval(interval);
  }, [checkAll]);

  const overall = overallFrom(results);
  const overallStyle = stateStyles(overall.state);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">System status</p>
        <h1 className="mt-3 font-[family-name:var(--font-sora)] text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
          Service status
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-[var(--muted)] sm:text-base">
          Live health checks for the services Ahjoor depends on. If something is broken, this page helps you tell
          whether it&apos;s you or the platform.
        </p>
      </div>

      <div className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 ${overallStyle.badge}`}>
        <div className="mt-0.5">{overallStyle.icon}</div>
        <div>
          <p className="font-semibold">{overallStyle.label}</p>
          <p className="text-sm opacity-90">{overall.message}</p>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <Clock className="h-4 w-4" aria-hidden="true" />
          <span>
            Last checked:{" "}
            {lastChecked ? lastChecked.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}
          </span>
          <span className="text-[var(--muted)]/70">· Auto-refreshes every 30s</span>
        </div>
        <button
          type="button"
          onClick={() => void checkAll()}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--card-hover)] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="space-y-4">
        {services.map((service) => {
          const result = results[service.id] ?? { state: "checking" as ServiceState, latencyMs: null };
          const styles = stateStyles(result.state);
          return (
            <div
              key={service.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {styles.icon}
                    <h2 className="text-base font-semibold text-[var(--text)]">{service.name}</h2>
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted)]">{service.description}</p>
                  <p className="mt-2 break-all text-xs text-[var(--muted)]/80">
                    Endpoint: <span className="font-mono">{service.url}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles.badge}`}>
                    {styles.label}
                  </span>
                  <span className="text-xs text-[var(--muted)]">
                    {result.latencyMs !== null ? `${result.latencyMs} ms` : "No response"}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-5 text-sm text-[var(--muted)]">
        <p className="font-medium text-[var(--text)]">Having trouble?</p>
        <p className="mt-1">
          If a service shows as degraded or down, the issue is likely on our side or with the upstream network.
          You can also check the{" "}
          <Link href="/help" className="text-[var(--primary)] underline underline-offset-2">Help Center</Link>{" "}
          or try again in a few minutes.
        </p>
      </div>
    </main>
  );
}
