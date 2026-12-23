"use client";

import { Ban } from "lucide-react";
import { useUserSafety } from "@/hooks/useCircleModeration";

function shortAddress(address: string) {
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

export default function BlockedUsersSection() {
  const { blockedUsers, unblockUser } = useUserSafety();

  return (
    <section
      className="p-6 rounded-2xl bg-[var(--content)] border border-[var(--ov-10)] space-y-4"
      aria-labelledby="blocked-users-heading"
    >
      <div>
        <h2
          id="blocked-users-heading"
          className="text-base font-bold font-sora text-[var(--text)] flex items-center gap-2"
        >
          <Ban size={18} className="text-[#4B6B76]" aria-hidden="true" />
          <span>Blocked Users</span>
        </h2>
        <p className="text-xs text-[var(--muted)] mt-1">
          Messages and direct messages from blocked users are hidden from you.
        </p>
      </div>

      {blockedUsers.length === 0 ? (
        <p className="text-xs text-[var(--muted)]">
          You have not blocked any users.
        </p>
      ) : (
        <ul className="space-y-2 list-none p-0">
          {blockedUsers.map((user) => (
            <li
              key={user.address}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--text)] truncate">
                  {user.alias ?? shortAddress(user.address)}
                </p>
                <p className="text-xs font-mono text-[var(--muted)] truncate">
                  {shortAddress(user.address)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => unblockUser(user.address)}
                className="shrink-0 rounded-lg border border-[var(--ov-10)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--ov-08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
              >
                Unblock
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
