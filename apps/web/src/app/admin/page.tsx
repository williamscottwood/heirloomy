import {
  COST_RATES,
  PLAN_PRICES,
  estimateCost,
  estimateTotalCost,
  formatBytes,
  formatCost,
  formatMinutes,
  getAdminSeries,
  listAdminUsers,
  type AdminBucket,
  type AdminPoint,
} from "@app/shared";
import Link from "next/link";

import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

import { AdminHeading, AdminPage, StatTile, TileGrid, formatDate } from "./admin-ui";
import { BarList, ChartCard, ColumnChart, type ChartColumn } from "./charts";
import { USER_FILTERS, addDays, type UserFilter } from "./filters";

const RANGES = [
  { value: "30", label: "30 days", text: "in the last 30 days" },
  { value: "90", label: "90 days", text: "in the last 90 days" },
  { value: "all", label: "All time", text: "in all" },
] as const;

const FEATURES: { filter: UserFilter; label: string }[] = [
  { filter: "voice", label: "Told a story by voice" },
  { filter: "wishes", label: "Added a wish" },
  { filter: "photos", label: "Added extra photos" },
  { filter: "sharing", label: "Share with family" },
  { filter: "memories", label: "Received family memories" },
  { filter: "challenge", label: "Started Three for Free" },
];

const count = (value: number) => value.toLocaleString("en-US");

/** Admin dashboard: /admin?range=30|90|all. Totals and counts only, never anyone's content. */
export default function AdminDashboardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <AdminPage>
      <Dashboard searchParams={searchParams} />
    </AdminPage>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await requireAdmin();
  const supabase = await createClient();
  const { range: rangeParam } = await searchParams;
  const range = RANGES.find((r) => r.value === rangeParam) ?? RANGES[0];
  const today = new Date().toISOString().slice(0, 10);
  const from = range.value === "all" ? null : addDays(today, 1 - Number(range.value));

  const users = await listAdminUsers(supabase, { from });
  // All time shows weeks while the site is young, months after that.
  const firstDay = users.at(-1)?.joined_at.slice(0, 10) ?? today;
  const bucket: AdminBucket =
    range.value === "30" ? "day" : range.value === "90" || firstDay > addDays(today, -180) ? "week" : "month";
  const { points, activity_since: activitySince, transcription_since: transcriptionSince } = await getAdminSeries(
    supabase,
    bucket,
    from,
  );

  const total = (pick: (user: (typeof users)[number]) => number) => users.reduce((sum, user) => sum + pick(user), 0);
  const cost = estimateTotalCost(users);
  const bytes = total((u) => u.photo_bytes + u.audio_bytes);
  const heirlooms = total((u) => u.heirlooms);
  const activeUsers = users.filter((u) => u.active_days_30 > 0).length;

  const columns = (filter: UserFilter, pick: (point: AdminPoint) => number[]): ChartColumn[] =>
    points.map((point) => ({
      label: pointLabel(point, bucket),
      values: pick(point),
      href: `/admin/users?show=${filter}&from=${point.from}&to=${point.to}`,
    }));
  const each = bucket === "day" ? "a day" : bucket === "week" ? "a week" : "a month";
  const costliest = [...users]
    .map((user) => ({ user, estimate: estimateCost(user) }))
    .sort((a, b) => b.estimate.onceTotal - a.estimate.onceTotal)
    .slice(0, 5)
    .filter(({ estimate }) => estimate.onceTotal > 0);

  return (
    <>
      <AdminHeading title="Dashboard" tab="/admin" />
      <nav aria-label="Period" className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {RANGES.map((r) =>
          r.value === range.value ? (
            <span key={r.value} aria-current="true" className="py-2 font-bold">
              {r.label}
            </span>
          ) : (
            <Link key={r.value} href={`/admin?range=${r.value}`} className="link py-2">
              {r.label}
            </Link>
          ),
        )}
      </nav>

      <TileGrid>
        <StatTile
          label="Users"
          value={count(users.length)}
          note={from ? `${count(users.filter((u) => u.period.joined).length)} joined ${range.text}` : undefined}
          href="/admin/users"
        />
        <StatTile
          label="Active users, last 30 days"
          value={activitySince ? count(activeUsers) : "Not yet"}
          note={activitySince ? `Counted since ${formatDate(activitySince)}` : "Counting starts with the next visit"}
          href={activitySince ? "/admin/users?show=active30" : undefined}
        />
        <StatTile
          label="Heirlooms"
          value={count(heirlooms)}
          note={`${users.length ? (heirlooms / users.length).toFixed(1) : 0} per user on average`}
          href="/admin/users?sort=heirlooms"
        />
        <StatTile
          label="Recorded"
          value={formatMinutes(total((u) => u.recorded_ms))}
          note={`${count(total((u) => u.recordings + u.family_memories))} saved recordings`}
          href="/admin/users?sort=minutes"
        />
        <StatTile
          label="Photos and audio stored"
          value={formatBytes(bytes)}
          note={`${formatBytes(total((u) => u.photo_bytes))} photos, ${formatBytes(total((u) => u.audio_bytes))} audio`}
          href="/admin/users?sort=storage"
        />
        <StatTile
          label="Estimated usage cost"
          value={`${formatCost(cost.monthlyTotal)} a month`}
          note={`Plus ${formatCost(cost.onceTotal)} for transcription so far`}
          href="/admin/users?sort=cost"
        />
      </TileGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <ColumnChart title={`Sign-ups ${each}`} series={["Sign-ups"]} columns={columns("joined", (p) => [p.signups])} format={count} whole />
        <ColumnChart
          title={`Active users ${each}`}
          note={activitySince ? `Counted since ${formatDate(activitySince)}.` : "Counting starts with the next visit."}
          series={["Active users"]}
          columns={columns("active", (p) => [p.active_users])}
          format={count}
          whole
        />
        <ColumnChart
          title={`Heirlooms added ${each}`}
          note="Heirlooms deleted since then aren't counted."
          series={["Told by voice", "Typed"]}
          columns={columns("added", (p) => [p.voice, p.typed])}
          format={count}
          whole
        />
        <ColumnChart
          title={`Minutes recorded ${each}`}
          note="Saved recordings only."
          series={["Owners", "Family memories"]}
          columns={columns("recorded", (p) => [p.own_ms / 60_000, p.family_ms / 60_000])}
          format={(minutes) => formatMinutes(minutes * 60_000)}
        />
        <ColumnChart
          title={`Speech turned into text ${each}`}
          note={
            transcriptionSince
              ? `Every clip since ${formatDate(transcriptionSince)}, saved or not; before that, saved recordings only.`
              : "Saved recordings only until the first clip is logged."
          }
          series={["Minutes"]}
          columns={columns("transcribed", (p) => [p.transcribed_ms / 60_000])}
          format={(minutes) => formatMinutes(minutes * 60_000)}
        />
        <ColumnChart
          title={`Storage added ${each}`}
          note="Files still stored today, by the day they arrived."
          series={["Photos", "Audio"]}
          columns={columns("files", (p) => [p.photo_bytes, p.audio_bytes])}
          format={formatBytes}
        />
        <ChartCard title="Users of each feature" note={`Out of ${count(users.length)} users, at any time.`}>
          <BarList
            rows={FEATURES.map(({ filter, label }) => {
              const value = users.filter(USER_FILTERS[filter].test).length;
              return { label, value, shown: count(value), href: `/admin/users?show=${filter}` };
            })}
          />
        </ChartCard>
        <ChartCard title="Highest transcription cost so far" note="Estimates. Select someone for the full breakdown.">
          {costliest.length === 0 ? (
            <p className="text-muted">Nothing transcribed yet.</p>
          ) : (
            <BarList
              rows={costliest.map(({ user, estimate }) => ({
                label: user.email ?? "No email",
                value: estimate.onceTotal,
                shown: formatCost(estimate.onceTotal),
                href: `/admin/users/${user.id}`,
              }))}
            />
          )}
        </ChartCard>
        <ChartCard title="Estimated cost a month, by type" note="Today's storage, and downloads assumed from the last 30 days' visits.">
          <BarList rows={cost.monthly.map((line) => ({ label: line.label, value: line.amount, shown: formatCost(line.amount) }))} />
        </ChartCard>
        <ChartCard title="Plan prices">
          <p>These are fixed, whatever people use, and aren&rsquo;t shared out between users. They apply only if you&rsquo;re on that plan.</p>
          <ul className="flex flex-col gap-1">
            {PLAN_PRICES.map((plan) => (
              <li key={plan.name} className="flex justify-between gap-3">
                <span>{plan.name}</span>
                <strong>${plan.monthly} a month</strong>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            All costs are estimates from prices published on {COST_RATES.checked}, before each plan&rsquo;s free
            allowance, so your bills may be lower.
          </p>
        </ChartCard>
      </div>
      <p className="text-sm text-muted">Days run midnight to midnight UTC.</p>
    </>
  );
}

function pointLabel(point: AdminPoint, bucket: AdminBucket): string {
  return new Date(`${point.from}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    ...(bucket === "month" ? { year: "numeric" } : { day: "numeric" }),
  });
}
