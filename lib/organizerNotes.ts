import { safeStorage } from "@/lib/safeStorage";

/**
 * Private notes an organizer keeps about a member (e.g. "pays late but
 * always pays"). Stored client-side only and keyed by circle + address, so
 * they are scoped to the circle they were written in and are never sent to
 * or rendered for other members.
 */
export interface OrganizerNote {
  text: string;
  updatedAt: string;
}

const NOTES_STORAGE_KEY = "ahjoorxmr:organizer-notes";
export const ORGANIZER_NOTES_UPDATED_EVENT = "ahjoor:organizer-notes-updated";

type NotesStore = Record<string, Record<string, OrganizerNote>>;

function scopeKey(circleId?: string): string {
  return circleId ?? "global";
}

function readStore(): NotesStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = safeStorage.getItem(NOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: NotesStore): void {
  safeStorage.setJSON(NOTES_STORAGE_KEY, store);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ORGANIZER_NOTES_UPDATED_EVENT));
  }
}

/** Reads every note for a circle, keyed by lowercased address. */
export function getOrganizerNotes(circleId?: string): Record<string, OrganizerNote> {
  return readStore()[scopeKey(circleId)] ?? {};
}

export function getOrganizerNote(circleId: string | undefined, address: string): OrganizerNote | null {
  return getOrganizerNotes(circleId)[address.toLowerCase()] ?? null;
}

/** Saves a note for a member. An empty/whitespace-only note clears it instead. */
export function saveOrganizerNote(circleId: string | undefined, address: string, text: string): void {
  const trimmed = text.trim();
  if (!trimmed) {
    clearOrganizerNote(circleId, address);
    return;
  }

  const store = readStore();
  const key = scopeKey(circleId);
  store[key] = {
    ...store[key],
    [address.toLowerCase()]: { text: trimmed, updatedAt: new Date().toISOString() },
  };
  writeStore(store);
}

export function clearOrganizerNote(circleId: string | undefined, address: string): void {
  const store = readStore();
  const key = scopeKey(circleId);
  if (!store[key]?.[address.toLowerCase()]) return;

  const rest = { ...store[key] };
  delete rest[address.toLowerCase()];
  store[key] = rest;
  writeStore(store);
}
