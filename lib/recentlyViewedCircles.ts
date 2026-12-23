import { safeStorage } from "@/lib/safeStorage";

const STORAGE_KEY = "ahjoor:recently-viewed-circles";
export const MAX_RECENTLY_VIEWED = 5;

// Same-tab components need a signal when localStorage changes — the native
// "storage" event only fires in *other* tabs, so we dispatch this ourselves.
export const RECENTLY_VIEWED_EVENT = "ahjoor:recently-viewed-circles-changed";

export interface RecentlyViewedCircle {
  id: string;
  name: string;
  viewedAt: string;
}

function isEntry(value: unknown): value is RecentlyViewedCircle {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === "string" && typeof entry.name === "string" && typeof entry.viewedAt === "string";
}

/** Recently viewed circles, most recent first. Stored locally only. */
export function getRecentlyViewedCircles(): RecentlyViewedCircle[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = safeStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEntry).slice(0, MAX_RECENTLY_VIEWED) : [];
  } catch {
    return [];
  }
}

function saveRecentlyViewedCircles(entries: RecentlyViewedCircle[]) {
  try {
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    window.dispatchEvent(new Event(RECENTLY_VIEWED_EVENT));
  } catch {
    // ignore storage errors
  }
}

/**
 * Moves a circle to the front of the recently viewed list (de-duped by id)
 * and caps the list at MAX_RECENTLY_VIEWED. Returns the new list.
 */
export function addRecentlyViewedCircle(circle: { id: string; name: string }): RecentlyViewedCircle[] {
  if (!circle.id) return getRecentlyViewedCircles();
  const existing = getRecentlyViewedCircles();
  const current = existing[0];
  // Re-viewing the circle already at the top with the same name is a no-op,
  // which avoids needless writes/events on every re-render.
  if (current && current.id === circle.id && current.name === circle.name) return existing;

  const next = [
    { id: circle.id, name: circle.name, viewedAt: new Date().toISOString() },
    ...existing.filter((entry) => entry.id !== circle.id),
  ].slice(0, MAX_RECENTLY_VIEWED);
  saveRecentlyViewedCircles(next);
  return next;
}

/** Drops a circle that no longer exists (deleted / removed) from the list. */
export function removeRecentlyViewedCircle(id: string): RecentlyViewedCircle[] {
  const existing = getRecentlyViewedCircles();
  const next = existing.filter((entry) => entry.id !== id);
  if (next.length !== existing.length) saveRecentlyViewedCircles(next);
  return next;
}

/** Keeps only entries whose circle id is still in `validIds`. */
export function pruneRecentlyViewedCircles(validIds: Iterable<string>): RecentlyViewedCircle[] {
  const valid = new Set(validIds);
  const existing = getRecentlyViewedCircles();
  const next = existing.filter((entry) => valid.has(entry.id));
  if (next.length !== existing.length) saveRecentlyViewedCircles(next);
  return next;
}

export function clearRecentlyViewedCircles(): void {
  saveRecentlyViewedCircles([]);
}
