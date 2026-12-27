import {
  COST_RATES,
  estimateCost,
  formatBytes,
  formatCost,
  formatMinutes,
  getAdminSeries,
  listAdminUsers,
  type CostLine,
} from "@app/shared";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

import { AdminHeading, AdminPage, StatTile, TileGrid, formatDate } from "../../admin-ui";
import { BarList, ChartCard, ColumnChart } from "../../charts";
import { addDays } from "../../filters";

/** One user: totals, estimated cost and activity. Never their stories, photos, recordings or wishes. */
export default function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <AdminPage>
      <UserDetail params={params} />
    </AdminPage>
  );
}

async function UserDetail({ params }: { params: PageProps<"/admin/users/[id]">["params"] }) {
  await requireAdmin();
  const supabase = await createClient();
  const { id } = await params;
  // Everyone is loaded so this user can be compared with the average.
  const users = await listAdminUsers(supabase);
  const user = users.find((u) => u.id === id);
  if (!user) {
    notFound();
  }

  const today = new Date().toISOString().slice(0, 10);
  const joined = user.joined_at.slice(0, 10);
  const yearAgo = addDays(today, -364);
  const from = joined > yearAgo ? joined : yearAgo;
  // Weeks for a newer account, months for an older one, a year at most.
  const bucket = from > addDays(today, -120) ? "week" : "month";
  const { points } = await getAdminSeries(supabase, bucket, from, user.id);
  const each = bucket === "week" ? "a week" : "a month";
  const columns = (pick: (point: (typeof points)[number]) => number[]) =>
    points.map((point) => ({
      label: new Date(`${point.from}T00:00:00Z`).toLocaleDateString("en-US", {
        timeZone: "UTC",
        month: "short",
        ...(bucket === "month" ? { year: "numeric" } : { day: "numeric" }),
      }),
      values: pick(point),
    }));

  const cost = estimateCost(user);
  const costs = users.map(estimateCost);
  const averageMonthly = costs.reduce((sum, c) => sum + c.monthlyTotal, 0) / users.length;
  const averageOnce = costs.reduce((sum, c) => sum + c.onceTotal, 0) / users.length;
  const averageHeirlooms = users.reduce((sum, u) => sum + u.heirlooms, 0) / users.length;
  const count = (value: number) => value.toLocaleString("en-US");
  const use = [
    { label: "Heirlooms told by voice", value: count(user.heirlooms_voice) },
    { label: "Their own recordings", value: count(user.recordings) },
    { label: "Family memories received", value: count(user.family_memories) },
    { label: "Memories added for relatives", value: count(user.memories_given) },
    { label: "Extra photos", value: count(user.extra_photos) },
    { label: "Wishes", value: count(user.wishes) },
    { label: "Three for Free picks", value: `${user.challenge_picks} of 3` },
    { label: "Family who can view", value: count(user.family_members) },
  ];

  return (
    <>
      <AdminHeading title={user.email ?? "No email"} tab="/admin/users" />
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <Link href="/admin/users" className="link">
          ← All users
        </Link>
        <span className="text-muted">
          Joined {formatDate(user.joined_at)}. Last sign-in: {formatDate(user.last_sign_in_at)}. Last active:{" "}
          {user.last_active_day ? formatDate(user.last_active_day) : "not seen since counting began"}.
        </span>
      </p>

      <TileGrid>
        <StatTile label="Heirlooms" value={count(user.heirlooms)} note={`Average user: ${averageHeirlooms.toFixed(1)}`} />
        <StatTile label="Recorded in their album" value={formatMinutes(user.recorded_ms)} note="Family memories included" />
        <StatTile
          label="Stored"
          value={formatBytes(user.photo_bytes + user.audio_bytes)}
          note={`${formatBytes(user.photo_bytes)} photos, ${formatBytes(user.audio_bytes)} audio`}
        />
        <StatTile
          label="Estimated cost a month"
          value={formatCost(cost.monthlyTotal)}
          note={`Average user: ${formatCost(averageMonthly)}`}
        />
        <StatTile
          label="Estimated transcription cost so far"
          value={formatCost(cost.onceTotal)}
          note={`Average user: ${formatCost(averageOnce)}`}
        />
        <StatTile label="Active days, last 30" value={count(user.active_days_30)} />
      </TileGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <CostCard title="Cost every month (estimate)" lines={cost.monthly} total={cost.monthlyTotal} />
        <CostCard title="Paid once, so far (estimate)" lines={cost.once} total={cost.onceTotal} />
        <ColumnChart
          title={`Heirlooms added ${each}`}
          series={["Told by voice", "Typed"]}
          columns={columns((p) => [p.voice, p.typed])}
          format={count}
          whole
        />
        <ColumnChart
          title={`Minutes recorded ${each}`}
          series={["Their own", "Family memories"]}
          columns={columns((p) => [p.own_ms / 60_000, p.family_ms / 60_000])}
          format={(minutes) => formatMinutes(minutes * 60_000)}
        />
        <ColumnChart
          title={`Storage added ${each}`}
          series={["Photos", "Audio"]}
          columns={columns((p) => [p.photo_bytes, p.audio_bytes])}
          format={formatBytes}
        />
        <ColumnChart
          title={`Active days ${each}`}
          series={["Active days"]}
          columns={columns((p) => [p.active_days])}
          format={count}
          whole
        />
        <ChartCard title="What they use">
          <dl className="flex flex-col">
            {use.map((item) => (
              <div key={item.label} className="flex justify-between gap-3 border-b border-line py-1.5 last:border-0">
                <dt>{item.label}</dt>
                <dd className="font-bold tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        </ChartCard>
        <ChartCard title="How costs are estimated">
          <ul className="flex list-disc flex-col gap-2 pl-5 leading-snug">
            <li>Prices are those published on {COST_RATES.checked}, before each plan&rsquo;s free allowance.</li>
            <li>Storage counts for the album&rsquo;s owner; transcription counts for whoever made the recording.</li>
            <li>
              Downloads aren&rsquo;t measured per user. Each active day is assumed to load every photo in their album
              once. Listening, and relatives&rsquo; visits, aren&rsquo;t included.
            </li>
            <li>Before clips were logged, only saved recordings are counted.</li>
            <li>Plan prices aren&rsquo;t shared out between users.</li>
          </ul>
        </ChartCard>
      </div>
    </>
  );
}

function CostCard({ title, lines, total }: { title: string; lines: CostLine[]; total: number }) {
  return (
    <ChartCard title={title}>
      <BarList
        rows={lines.map((line) => ({ label: line.label, value: line.amount, shown: formatCost(line.amount), detail: line.how }))}
      />
      <p className="mt-auto flex justify-between gap-3 border-t border-line pt-3 font-bold">
        <span>Total</span>
        <span className="tabular-nums">{formatCost(total)}</span>
      </p>
    </ChartCard>
  );
}
