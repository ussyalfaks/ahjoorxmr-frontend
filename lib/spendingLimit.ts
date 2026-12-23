export const SPENDING_LIMIT_STORAGE_KEY = "ahjoor:spending-limit";

export interface SpendingLimitSettings {
  enabled: boolean;
  /** Max amount per transaction, in USDT. */
  maxAmount: number;
}

export const defaultSpendingLimitSettings: SpendingLimitSettings = {
  enabled: false,
  maxAmount: 0,
};

export function getSpendingLimitSettings(): SpendingLimitSettings {
  if (typeof window === "undefined") return defaultSpendingLimitSettings;
  try {
    const raw = localStorage.getItem(SPENDING_LIMIT_STORAGE_KEY);
    if (!raw) return defaultSpendingLimitSettings;
    const parsed = JSON.parse(raw) as Partial<SpendingLimitSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      maxAmount:
        typeof parsed.maxAmount === "number" && Number.isFinite(parsed.maxAmount) && parsed.maxAmount >= 0
          ? parsed.maxAmount
          : 0,
    };
  } catch {
    return defaultSpendingLimitSettings;
  }
}

export function saveSpendingLimitSettings(settings: SpendingLimitSettings): void {
  localStorage.setItem(SPENDING_LIMIT_STORAGE_KEY, JSON.stringify(settings));
}

export function exceedsSpendingLimit(amount: number, settings: SpendingLimitSettings): boolean {
  if (!settings.enabled) return false;
  if (!Number.isFinite(settings.maxAmount) || settings.maxAmount <= 0) return false;
  return amount > settings.maxAmount;
}
