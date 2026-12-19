/**
 * Static public holiday calendar used to shift contribution/payout deadlines
 * that land on a day banks and off-ramp rails are typically closed. Only
 * fixed calendar-date holidays are modeled (no Easter/Eid/Thanksgiving-style
 * variable dates) — good enough for a demo-data app, and swappable for a
 * real holiday API/library behind the same functions later.
 */

export interface PublicHoliday {
  name: string;
  month: number; // 1-12
  day: number;
}

// Observed everywhere a circle might run, regardless of country.
const COMMON_HOLIDAYS: PublicHoliday[] = [
  { name: "New Year's Day", month: 1, day: 1 },
  { name: "Christmas Day", month: 12, day: 25 },
];

// A small, deliberately non-exhaustive set of fixed-date national holidays
// for the countries behind lib/timezone.ts's COMMON_TIMEZONES list.
const COUNTRY_HOLIDAYS: Record<string, PublicHoliday[]> = {
  NG: [
    { name: "Workers' Day", month: 5, day: 1 },
    { name: "Democracy Day", month: 6, day: 12 },
    { name: "Independence Day", month: 10, day: 1 },
  ],
  US: [
    { name: "Juneteenth", month: 6, day: 19 },
    { name: "Independence Day", month: 7, day: 4 },
    { name: "Veterans Day", month: 11, day: 11 },
  ],
  CA: [{ name: "Canada Day", month: 7, day: 1 }],
  GB: [{ name: "Boxing Day", month: 12, day: 26 }],
  ZA: [
    { name: "Freedom Day", month: 4, day: 27 },
    { name: "Youth Day", month: 6, day: 16 },
  ],
  KE: [
    { name: "Madaraka Day", month: 6, day: 1 },
    { name: "Jamhuri Day", month: 12, day: 12 },
  ],
  EG: [{ name: "Revolution Day", month: 7, day: 23 }],
  AU: [{ name: "Australia Day", month: 1, day: 26 }],
  NZ: [{ name: "Waitangi Day", month: 2, day: 6 }],
  IN: [{ name: "Republic Day", month: 1, day: 26 }],
  SG: [{ name: "National Day", month: 8, day: 9 }],
  JP: [{ name: "Culture Day", month: 11, day: 3 }],
  HK: [{ name: "Establishment Day", month: 7, day: 1 }],
  AE: [{ name: "National Day", month: 12, day: 2 }],
  FR: [{ name: "Bastille Day", month: 7, day: 14 }],
  DE: [{ name: "German Unity Day", month: 10, day: 3 }],
  NL: [{ name: "King's Day", month: 4, day: 27 }],
  BR: [{ name: "Independence Day", month: 9, day: 7 }],
};

// Maps lib/timezone.ts's COMMON_TIMEZONES to the country whose holidays apply.
const TIMEZONE_COUNTRY: Record<string, string> = {
  UTC: "UTC",
  "Africa/Lagos": "NG",
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Africa/Nairobi": "KE",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Sao_Paulo": "BR",
  "America/Toronto": "CA",
  "Asia/Dubai": "AE",
  "Asia/Kolkata": "IN",
  "Asia/Singapore": "SG",
  "Asia/Tokyo": "JP",
  "Asia/Hong_Kong": "HK",
  "Europe/London": "GB",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Amsterdam": "NL",
  "Australia/Sydney": "AU",
  "Pacific/Auckland": "NZ",
};

/** Maximum consecutive holidays a deadline can be pushed through. */
const MAX_SHIFT_DAYS = 14;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function getCountryForTimezone(timezone: string): string {
  return TIMEZONE_COUNTRY[timezone] ?? "US";
}

function getHolidaysForCountry(countryCode: string): PublicHoliday[] {
  return [...COMMON_HOLIDAYS, ...(COUNTRY_HOLIDAYS[countryCode] ?? [])];
}

/** The calendar month/day a UTC instant falls on *in the given timezone*. */
function getLocalMonthDay(date: Date, timezone: string): { month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  return {
    month: Number(parts.find((p) => p.type === "month")?.value),
    day: Number(parts.find((p) => p.type === "day")?.value),
  };
}

/** The public holiday a date falls on in the given timezone, if any. */
export function getPublicHoliday(date: Date, timezone: string): PublicHoliday | null {
  const countryCode = getCountryForTimezone(timezone);
  const { month, day } = getLocalMonthDay(date, timezone);
  return getHolidaysForCountry(countryCode).find((h) => h.month === month && h.day === day) ?? null;
}

export function isPublicHoliday(date: Date, timezone: string): boolean {
  return getPublicHoliday(date, timezone) !== null;
}

export interface HolidayShiftResult {
  /** The deadline, pushed a day at a time past any holidays it landed on. */
  date: Date;
  /** Whether the input date fell on at least one holiday. */
  shifted: boolean;
  /** Name of the last holiday shifted past, for display (e.g. a UI note). */
  reason: string | null;
}

/**
 * Pushes a deadline forward one day at a time for as long as it keeps
 * landing on a public holiday (in the given timezone), so contributions and
 * payouts never fall due on a day banks/payment rails are closed.
 */
export function shiftPastPublicHolidays(date: Date, timezone: string): HolidayShiftResult {
  let current = date;
  let shifted = false;
  let reason: string | null = null;

  for (let i = 0; i < MAX_SHIFT_DAYS; i++) {
    const holiday = getPublicHoliday(current, timezone);
    if (!holiday) break;
    shifted = true;
    reason = holiday.name;
    current = new Date(current.getTime() + ONE_DAY_MS);
  }

  return { date: current, shifted, reason };
}
