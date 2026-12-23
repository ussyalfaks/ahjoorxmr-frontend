"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  totalSaved: number;
  activeCircles: number;
  payoutsCompleted: number;
  currency: string;
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    Math.round(value)
  );
}

function StatCard({
  label,
  value,
  prefix = "",
  suffix = "",
  animate,
}: {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  animate: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [display, setDisplay] = useState(animate ? 0 : value);
  const [started, setStarted] = useState(!animate);

  useEffect(() => {
    if (!animate) {
      setDisplay(value);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          obs.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [animate, value]);

  useEffect(() => {
    if (!started || !animate) return;
    let raf = 0;
    const duration = 1600;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, animate, value]);

  return (
    <div
      ref={ref}
      className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center shadow-sm"
    >
      <p className="font-[family-name:var(--font-sora)] text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
        <span className="tabular-nums">
          {prefix}
          {formatNumber(display)}
          {suffix}
        </span>
      </p>
      <p className="mt-2 text-sm font-medium text-[var(--muted)]">{label}</p>
    </div>
  );
}

export default function PlatformStatsCounters({
  totalSaved,
  activeCircles,
  payoutsCompleted,
  currency,
}: Props) {
  const reduced = usePrefersReducedMotion();
  const animate = !reduced;

  return (
    <div className="mt-10 grid gap-4 sm:grid-cols-3">
      <StatCard
        label="Total saved"
        value={totalSaved}
        suffix={` ${currency}`}
        animate={animate}
      />
      <StatCard label="Active circles" value={activeCircles} animate={animate} />
      <StatCard
        label="Payouts completed"
        value={payoutsCompleted}
        animate={animate}
      />
    </div>
  );
}
