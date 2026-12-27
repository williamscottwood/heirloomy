/**
 * Figures for the website's /admin pages. The database functions check that
 * the caller is an administrator (platform_admins) and return only emails,
 * dates, counts and sizes. See the 20261227000000_platform_admin migration.
 */
import type { AppSupabaseClient } from "./client";

/** One user's summary, from admin_users. */
export type AdminUser = {
  id: string;
  email: string | null;
  joined_at: string;
  last_sign_in_at: string | null;
  /** YYYY-MM-DD; null until tracking has seen them. */
  last_active_day: string | null;
  active_days_30: number;
  heirlooms: number;
  heirlooms_voice: number;
  recordings: number;
  /** Relatives' recordings on this user's heirlooms. */
  family_memories: number;
  /** Recordings this user added to relatives' heirlooms. */
  memories_given: number;
  /** Everything recorded in this user's album, relatives' memories included. */
  recorded_ms: number;
  extra_photos: number;
  wishes: number;
  challenge_picks: number;
  family_members: number;
  photo_bytes: number;
  audio_bytes: number;
  database_bytes: number;
  transcribed_clips: number;
  transcribed_ms: number;
  /** The same kinds of figures inside the days asked for. */
  period: {
    joined: boolean;
    heirlooms: number;
    recorded_ms: number;
    file_bytes: number;
    active_days: number;
    transcribed_ms: number;
  };
};

export type AdminBucket = "day" | "week" | "month";

/** One day, week or month, from admin_series. `to` is the day after it ends. */
export type AdminPoint = {
  from: string;
  to: string;
  signups: number;
  typed: number;
  voice: number;
  own_ms: number;
  family_ms: number;
  photo_bytes: number;
  audio_bytes: number;
  active_users: number;
  active_days: number;
  transcribed_ms: number;
};

export type AdminSeries = {
  /** When each kind of tracking started; null if nothing is recorded yet. */
  activity_since: string | null;
  transcription_since: string | null;
  points: AdminPoint[];
};

/** Whether the signed-in user is an administrator. Any failure means no. */
export async function isPlatformAdmin(client: AppSupabaseClient): Promise<boolean> {
  const { data, error } = await client.rpc("is_platform_admin");
  return !error && data === true;
}

export async function listAdminUsers(
  client: AppSupabaseClient,
  options: { from?: string | null; to?: string | null; userId?: string } = {},
): Promise<AdminUser[]> {
  const { data, error } = await client.rpc("admin_users", {
    from_day: options.from ?? null,
    to_day: options.to ?? null,
    only_user: options.userId ?? null,
  });
  if (error) throw new Error(`Couldn't load users: ${error.message}`);
  return data as AdminUser[];
}

export async function getAdminSeries(
  client: AppSupabaseClient,
  bucket: AdminBucket,
  from: string | null,
  userId?: string,
): Promise<AdminSeries> {
  const { data, error } = await client.rpc("admin_series", {
    bucket,
    from_day: from,
    only_user: userId ?? null,
  });
  if (error) throw new Error(`Couldn't load the figures: ${error.message}`);
  return data as AdminSeries;
}

/**
 * Published prices in US dollars, before the free allowance each plan
 * includes. Check them now and then, and change the date when you do.
 */
export const COST_RATES = {
  checked: "27 December 2026",
  /** Deepgram Nova-3, pre-recorded, one language, pay as you go. */
  transcriptionPerMinute: 0.0043,
  /** Supabase Edge Functions: $2 per million calls. */
  functionCall: 0.000002,
  /** Supabase file storage. */
  storagePerGbMonth: 0.0213,
  /** Supabase database disk. */
  databasePerGbMonth: 0.125,
  /** Supabase egress, uncached. */
  downloadPerGb: 0.09,
} as const;

/** Monthly plan prices, not shared out between users. */
export const PLAN_PRICES = [
  { name: "Supabase Pro", monthly: 25 },
  { name: "Vercel Pro", monthly: 20 },
] as const;

export type CostLine = {
  key: "transcription" | "functions" | "files" | "database" | "downloads";
  label: string;
  amount: number;
  /** How the amount was worked out, in words. */
  how: string;
};

export type CostEstimate = {
  /** Paid once, when a clip is transcribed: the total so far. */
  once: CostLine[];
  onceTotal: number;
  /** Paid every month, at today's size and the last 30 days' visits. */
  monthly: CostLine[];
  monthlyTotal: number;
};

type CostInputs = Pick<
  AdminUser,
  "transcribed_ms" | "transcribed_clips" | "photo_bytes" | "audio_bytes" | "database_bytes" | "active_days_30"
>;

const sum = (lines: CostLine[]) => lines.reduce((total, line) => total + line.amount, 0);

/** Estimated cost of one user. */
export function estimateCost(user: CostInputs): CostEstimate {
  const R = COST_RATES;
  const minutes = user.transcribed_ms / 60_000;
  const files = user.photo_bytes + user.audio_bytes;
  // Nobody measures downloads per user, so assume that each day they visit,
  // every photo in their album is loaded once (the album shows them all).
  const downloads = user.photo_bytes * user.active_days_30;
  const once: CostLine[] = [
    {
      key: "transcription",
      label: "Turning speech into text",
      amount: minutes * R.transcriptionPerMinute,
      how: `${minutes.toFixed(1)} minutes × $${R.transcriptionPerMinute} a minute`,
    },
    {
      key: "functions",
      label: "Transcription requests",
      amount: user.transcribed_clips * R.functionCall,
      how: `${user.transcribed_clips.toLocaleString("en-US")} requests × $2 per million`,
    },
  ];
  const monthly: CostLine[] = [
    {
      key: "files",
      label: "Photo and audio storage",
      amount: (files / 1e9) * R.storagePerGbMonth,
      how: `${formatBytes(files)} × $${R.storagePerGbMonth} per GB a month`,
    },
    {
      key: "database",
      label: "Database",
      amount: (user.database_bytes / 1e9) * R.databasePerGbMonth,
      how: `${formatBytes(user.database_bytes)} × $${R.databasePerGbMonth} per GB a month`,
    },
    {
      key: "downloads",
      label: "Photo downloads (assumed)",
      amount: (downloads / 1e9) * R.downloadPerGb,
      how: `${user.active_days_30} active ${user.active_days_30 === 1 ? "day" : "days"} in the last 30 × ${formatBytes(user.photo_bytes)} of photos × $${R.downloadPerGb} per GB`,
    },
  ];
  return { once, onceTotal: sum(once), monthly, monthlyTotal: sum(monthly) };
}

/** Everyone's figures added together, to estimate line by line for the whole site. */
export function estimateTotalCost(users: AdminUser[]): CostEstimate {
  const parts = users.map(estimateCost);
  const add = (pick: (c: CostEstimate) => CostLine[]) =>
    pick(estimateCost({ transcribed_ms: 0, transcribed_clips: 0, photo_bytes: 0, audio_bytes: 0, database_bytes: 0, active_days_30: 0 }))
      .map((line, i) => ({ ...line, how: "", amount: parts.reduce((total, part) => total + (pick(part)[i]?.amount ?? 0), 0) }));
  const once = add((c) => c.once);
  const monthly = add((c) => c.monthly);
  return { once, onceTotal: sum(once), monthly, monthlyTotal: sum(monthly) };
}

/** "1.4 MB". Uses 1,000s, as the providers' prices do. */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${Math.round(bytes)} bytes`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 999.5 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value).toLocaleString("en-US")} ${units[unit]}`;
}

/** Small amounts keep enough digits to mean something: "$0.0043", "$1.20". */
export function formatCost(amount: number): string {
  if (amount === 0) return "$0.00";
  if (amount < 0.0001) return "under $0.0001";
  if (amount < 0.1) return `$${amount.toFixed(4)}`;
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "12.5 min", from milliseconds. */
export function formatMinutes(ms: number): string {
  const minutes = ms / 60_000;
  return `${minutes < 100 ? Number(minutes.toFixed(1)) : Math.round(minutes).toLocaleString("en-US")} min`;
}
