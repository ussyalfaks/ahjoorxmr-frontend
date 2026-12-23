import { Wrench } from "lucide-react";
import { publicEnv } from "@/lib/env";

export const metadata = {
  title: "Maintenance | Ahjoor",
};

export default function MaintenancePage() {
  const message = publicEnv.maintenanceMessage;
  const endTime = publicEnv.maintenanceEndTime;

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center px-6">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--ov-10)] bg-[var(--content)] p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#4B6B76]/15 text-[#4B6B76]">
          <Wrench size={28} aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#4B6B76]">Scheduled maintenance</p>
        <h1 className="mt-3 text-2xl font-bold font-sora">We’ll be back soon</h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">{message}</p>
        {endTime ? (
          <p className="mt-4 text-sm text-[var(--text)]">
            <span className="font-semibold">Expected back:</span> {endTime}
          </p>
        ) : null}
        <p className="mt-6 text-xs text-[var(--muted)]">If you need urgent help, please check our status page for updates.</p>
      </div>
    </main>
  );
}
