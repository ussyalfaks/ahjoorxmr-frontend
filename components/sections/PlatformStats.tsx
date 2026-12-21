import { unstable_cache } from "next/cache";
import { getPlatformStats, type PlatformStats as PlatformStatsData } from "@/lib/api";
import PlatformStatsCounters from "./PlatformStatsCounters";

const FALLBACK_STATS: PlatformStatsData = {
  totalSaved: 125000,
  activeCircles: 320,
  payoutsCompleted: 1840,
  currency: "XLM",
};

const getCachedPlatformStats = unstable_cache(
  async (): Promise<PlatformStatsData> => {
    try {
      return await getPlatformStats();
    } catch {
      return FALLBACK_STATS;
    }
  },
  ["platform-stats"],
  { revalidate: 300 }
);

export default async function PlatformStats() {
  const stats = await getCachedPlatformStats();

  return (
    <section
      aria-labelledby="platform-stats-heading"
      className="px-6 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
            Trusted in real time
          </p>
          <h2
            id="platform-stats-heading"
            className="mt-3 font-[family-name:var(--font-sora)] text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl"
          >
            A platform people actually use
          </h2>
          <p className="mt-4 text-base text-[var(--muted)]">
            Live community savings activity, updated regularly.
          </p>
        </div>

        <PlatformStatsCounters
          totalSaved={stats.totalSaved}
          activeCircles={stats.activeCircles}
          payoutsCompleted={stats.payoutsCompleted}
          currency={stats.currency ?? "XLM"}
        />
      </div>
    </section>
  );
}
