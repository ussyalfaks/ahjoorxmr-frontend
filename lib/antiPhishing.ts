import { safeStorage } from "@/lib/safeStorage";

/**
 * Personal anti-phishing phrase (issue #406).
 *
 * The user picks a phrase that only they and Ahjoor know. Every genuine
 * Ahjoor email and the app header show it, so a message that is missing the
 * phrase (or shows the wrong one) is a sign of a phishing copy.
 */

export const ANTI_PHISHING_STORAGE_KEY = "ahjoor:anti-phishing-phrase";
export const ANTI_PHISHING_UPDATED_EVENT = "ahjoor:anti-phishing-updated";

export const ANTI_PHISHING_MIN_LENGTH = 4;
export const ANTI_PHISHING_MAX_LENGTH = 32;

export function getAntiPhishingPhrase(): string | null {
  const raw = safeStorage.getItem(ANTI_PHISHING_STORAGE_KEY);
  const phrase = raw?.trim();
  return phrase ? phrase : null;
}

/** Returns an error message, or null when the phrase is valid. */
export function validateAntiPhishingPhrase(input: string): string | null {
  const phrase = input.trim();
  if (phrase.length < ANTI_PHISHING_MIN_LENGTH) {
    return `Use at least ${ANTI_PHISHING_MIN_LENGTH} characters.`;
  }
  if (phrase.length > ANTI_PHISHING_MAX_LENGTH) {
    return `Use at most ${ANTI_PHISHING_MAX_LENGTH} characters.`;
  }
  if (/[<>]/.test(phrase)) {
    return "The phrase can't contain < or >.";
  }
  return null;
}

function notify() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ANTI_PHISHING_UPDATED_EVENT));
  }
}

export function saveAntiPhishingPhrase(input: string): string {
  const error = validateAntiPhishingPhrase(input);
  if (error) throw new Error(error);
  const phrase = input.trim();
  safeStorage.setItem(ANTI_PHISHING_STORAGE_KEY, phrase);
  notify();
  return phrase;
}

export function clearAntiPhishingPhrase(): void {
  safeStorage.removeItem(ANTI_PHISHING_STORAGE_KEY);
  notify();
}
