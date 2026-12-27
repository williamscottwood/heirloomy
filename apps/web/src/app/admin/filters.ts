import type { AdminUser } from "@app/shared";

/** What a click on the dashboard can narrow the user list to. */
export const USER_FILTERS = {
  // Within the days clicked (uses `period`).
  joined: { text: "who joined", inPeriod: true, test: (u) => u.period.joined },
  added: { text: "who added heirlooms", inPeriod: true, test: (u) => u.period.heirlooms > 0 },
  recorded: { text: "whose albums gained recordings", inPeriod: true, test: (u) => u.period.recorded_ms > 0 },
  files: { text: "whose albums gained photos or audio", inPeriod: true, test: (u) => u.period.file_bytes > 0 },
  active: { text: "who were active", inPeriod: true, test: (u) => u.period.active_days > 0 },
  transcribed: { text: "who had speech turned into text", inPeriod: true, test: (u) => u.period.transcribed_ms > 0 },
  // At any time.
  active30: { text: "active in the last 30 days", inPeriod: false, test: (u) => u.active_days_30 > 0 },
  voice: { text: "with a story told by voice", inPeriod: false, test: (u) => u.heirlooms_voice > 0 },
  photos: { text: "with extra photos", inPeriod: false, test: (u) => u.extra_photos > 0 },
  wishes: { text: "who added wishes", inPeriod: false, test: (u) => u.wishes > 0 },
  sharing: { text: "who share their album", inPeriod: false, test: (u) => u.family_members > 0 },
  memories: { text: "with family memories on their heirlooms", inPeriod: false, test: (u) => u.family_memories > 0 },
  challenge: { text: "who started Three for Free", inPeriod: false, test: (u) => u.challenge_picks > 0 },
} satisfies Record<string, { text: string; inPeriod: boolean; test: (user: AdminUser) => boolean }>;

export type UserFilter = keyof typeof USER_FILTERS;

export function parseUserFilter(value: unknown): UserFilter | null {
  return typeof value === "string" && Object.hasOwn(USER_FILTERS, value) ? (value as UserFilter) : null;
}

/** A real YYYY-MM-DD date from the address bar, or null. */
export function parseDay(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}

/** The day `days` after (or before) a YYYY-MM-DD day. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
