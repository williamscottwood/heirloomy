import {
  estimateCost,
  formatBytes,
  formatCost,
  formatMinutes,
  listAdminUsers,
  type AdminUser,
  type CostEstimate,
} from "@app/shared";
import Form from "next/form";
import Link from "next/link";

import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

import { AutoSubmitSelect } from "../../auto-submit-select";
import { AdminHeading, AdminPage, StatTile, TileGrid, formatDate } from "../admin-ui";
import { USER_FILTERS, addDays, parseDay, parseUserFilter } from "../filters";

type Row = { user: AdminUser; cost: CostEstimate };

const SORTS: { value: string; label: string; by: (row: Row) => number }[] = [
  { value: "newest", label: "Newest first", by: ({ user }) => Date.parse(user.joined_at) },
  { value: "seen", label: "Last sign-in", by: ({ user }) => Date.parse(user.last_sign_in_at ?? "1970-01-01") },
  { value: "heirlooms", label: "Most heirlooms", by: ({ user }) => user.heirlooms },
  { value: "minutes", label: "Most recorded", by: ({ user }) => user.recorded_ms },
  { value: "storage", label: "Most storage", by: ({ user }) => user.photo_bytes + user.audio_bytes },
  { value: "cost", label: "Highest cost a month", by: ({ cost }) => cost.monthlyTotal },
  { value: "transcription", label: "Highest transcription cost", by: ({ cost }) => cost.onceTotal },
];

/** All users: /admin/users?q=&sort=&show=&from=&to=. The last three come from clicks on the dashboard. */
export default function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <AdminPage>
      <Users searchParams={searchParams} />
    </AdminPage>
  );
}

async function Users({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  await requireAdmin();
  const supabase = await createClient();
  const params = await searchParams;
  const search = (typeof params.q === "string" ? params.q : "").trim();
  const sort = SORTS.find((s) => s.value === params.sort) ?? SORTS[0]!;
  const show = parseUserFilter(params.show);
  const from = parseDay(params.from);
  const to = parseDay(params.to);
  const filter = show ? USER_FILTERS[show] : null;

  const users = await listAdminUsers(supabase, { from, to });
  const rows = users
    .filter((user) => !filter || filter.test(user))
    .filter((user) => (user.email ?? "").toLowerCase().includes(search.toLowerCase()))
    .map((user): Row => ({ user, cost: estimateCost(user) }))
    .sort((a, b) => sort.by(b) - sort.by(a));

  const lastDay = to ? addDays(to, -1) : null;
  const period =
    filter?.inPeriod && from && lastDay
      ? from === lastDay
        ? ` on ${formatDate(from)}`
        : ` from ${formatDate(from)} to ${formatDate(lastDay)}`
      : "";
  const heirlooms = rows.map((row) => row.user.heirlooms).sort((a, b) => a - b);
  const totalCost = rows.reduce((sum, row) => sum + row.cost.monthlyTotal, 0);

  return (
    <>
      <AdminHeading title="Users" tab="/admin/users" />
      {filter && (
        <p className="card card-sun flex flex-wrap items-center justify-between gap-3">
          <span>
            Showing users <strong>{filter.text}</strong>
            {period}.
          </span>
          <Link href="/admin/users" className="link">
            Show everyone
          </Link>
        </p>
      )}
      <TileGrid>
        <StatTile label={filter || search ? "Users shown" : "Users"} value={rows.length.toLocaleString("en-US")} />
        <StatTile
          label="Heirlooms per user"
          value={rows.length ? (heirlooms.reduce((a, b) => a + b, 0) / rows.length).toFixed(1) : "0"}
          note={`Average. Half have ${median(heirlooms)} or fewer.`}
        />
        <StatTile
          label="Estimated cost per user"
          value={`${formatCost(rows.length ? totalCost / rows.length : 0)} a month`}
          note={`Average. ${formatCost(totalCost)} for everyone shown.`}
        />
      </TileGrid>

      <Form action="/admin/users" role="search" className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {show && <input type="hidden" name="show" value={show} />}
        {from && <input type="hidden" name="from" value={from} />}
        {to && <input type="hidden" name="to" value={to} />}
        <label htmlFor="q" className="sr-only">
          Search by email
        </label>
        <input key={search} id="q" name="q" type="search" defaultValue={search} placeholder="Search by email" className="input flex-1" />
        <label className="flex items-center gap-2">
          <span className="text-muted">Sort</span>
          <AutoSubmitSelect key={sort.value} name="sort" defaultValue={sort.value} className="input w-auto min-w-0">
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </AutoSubmitSelect>
        </label>
        <button type="submit" className="btn">
          Search
        </button>
      </Form>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-muted">No users match.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <UserRow key={row.user.id} {...row} />
          ))}
        </ul>
      )}
      <p className="text-sm text-muted">Costs are estimates. Open a user to see how each one is worked out.</p>
    </>
  );
}

/** A user as one card: a single line of figures on wide screens, two columns on phones. */
function UserRow({ user, cost }: Row) {
  const figures = [
    { label: "Heirlooms", value: user.heirlooms.toLocaleString("en-US") },
    { label: "Recorded", value: formatMinutes(user.recorded_ms) },
    { label: "Storage", value: formatBytes(user.photo_bytes + user.audio_bytes) },
    { label: "Cost a month", value: formatCost(cost.monthlyTotal) },
    { label: "Transcription", value: formatCost(cost.onceTotal) },
  ];
  return (
    <li className="card grid items-center gap-3 lg:grid-cols-[minmax(0,2fr)_3fr]">
      <div className="min-w-0">
        <Link href={`/admin/users/${user.id}`} className="link font-bold wrap-anywhere">
          {user.email ?? "No email"}
        </Link>
        <p className="text-sm text-muted">
          Joined {formatDate(user.joined_at)}. Last sign-in: {formatDate(user.last_sign_in_at)}.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-xs text-muted">{figure.label}</dt>
            <dd className="font-bold tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function median(sorted: number[]): number {
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
}
