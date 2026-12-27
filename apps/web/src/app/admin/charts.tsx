import Link from "next/link";
import type { ReactNode } from "react";

/*
 * Small charts drawn with plain HTML, so there is no chart library. Every
 * chart has a "Show as a table" version with the same links, which is what
 * keyboards and screen readers use; the drawing itself is hidden from them.
 */

const FILLS = ["bg-chart-1", "bg-chart-2"] as const;

export type ChartColumn = {
  /** e.g. "Dec 3" */
  label: string;
  /** One value per series, bottom of the stack first. */
  values: number[];
  href?: string;
};

/** The next tidy number at or above `value`: 1, 2, 5, 10, 20, 50... */
function tidyMax(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((step) => step * power).find((candidate) => candidate >= value * 0.9999) ?? 10 * power;
}

export function ChartCard({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="card flex min-w-0 flex-col gap-3 p-5">
      <h2 className="font-display text-xl font-bold leading-tight">{title}</h2>
      {children}
      {note && <p className="text-sm leading-snug text-muted">{note}</p>}
    </section>
  );
}

/** Columns over time, one or two series stacked. */
export function ColumnChart({
  title,
  note,
  series,
  columns,
  format,
  whole = false,
}: {
  title: string;
  note?: ReactNode;
  series: [string] | [string, string];
  columns: ChartColumn[];
  format: (value: number) => string;
  /** The values are counts, so half steps on the scale make no sense. */
  whole?: boolean;
}) {
  const totals = columns.map((column) => column.values.reduce((a, b) => a + b, 0));
  const grandTotal = totals.reduce((a, b) => a + b, 0);
  const max = tidyMax(Math.max(0, ...totals));
  const ticks = whole && max % 2 !== 0 ? [max, 0] : [max, max / 2, 0];
  const middle = columns[Math.floor((columns.length - 1) / 2)];

  return (
    <ChartCard title={title} note={note}>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {series.map((name, i) => (
            <li key={name} className="flex items-center gap-2">
              <span className={`h-3 w-3 rounded-sm ${FILLS[i]}`} aria-hidden="true" />
              {name}
            </li>
          ))}
        </ul>
      )}
      {grandTotal === 0 ? (
        <p className="flex h-40 items-center justify-center text-muted">Nothing in this period yet</p>
      ) : (
        <div aria-hidden="true" className="flex gap-2 pt-2">
          <div className="flex h-40 flex-col justify-between text-right text-xs text-muted">
            {ticks.map((tick) => (
              <span key={tick} className="flex h-0 items-center justify-end whitespace-nowrap">
                {format(tick)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-40">
              {ticks.map((tick) => (
                <div
                  key={tick}
                  className="absolute inset-x-0 border-t border-line"
                  style={{ bottom: `${(tick / max) * 100}%` }}
                />
              ))}
              <div className="absolute inset-0 flex gap-0.5">
                {columns.map((column, i) => (
                  <Column
                    key={column.label}
                    column={column}
                    series={series}
                    max={max}
                    format={format}
                    onRight={i >= columns.length / 2}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-between pt-1 text-xs text-muted">
              <span>{columns[0]?.label}</span>
              {columns.length > 4 && <span>{middle?.label}</span>}
              {columns.length > 1 && <span>{columns.at(-1)?.label}</span>}
            </div>
          </div>
        </div>
      )}
      {grandTotal > 0 && <ColumnTable title={title} series={series} columns={columns} format={format} />}
    </ChartCard>
  );
}

function Column({
  column,
  series,
  max,
  format,
  onRight,
}: {
  column: ChartColumn;
  series: string[];
  max: number;
  format: (value: number) => string;
  onRight: boolean;
}) {
  const shown = column.values.flatMap((value, i) => (value > 0 ? [{ value, i }] : []));
  const inside = (
    <>
      <span className="flex h-full w-full max-w-6 flex-col-reverse gap-0.5">
        {shown.map(({ value, i }, position) => (
          <span
            key={i}
            className={`block min-h-0.5 w-full ${FILLS[i]} ${position === shown.length - 1 ? "rounded-t" : ""}`}
            style={{ height: `${(value / max) * 100}%` }}
          />
        ))}
      </span>
      <span
        className={`pointer-events-none absolute top-0 z-10 hidden w-max max-w-60 flex-col rounded-lg bg-ink px-3 py-2 text-left text-sm text-surface shadow-lg group-hover:flex ${onRight ? "right-full mr-1" : "left-full ml-1"}`}
      >
        <strong>{column.label}</strong>
        {series.map((name, i) => (
          <span key={name}>
            {name}: {format(column.values[i] ?? 0)}
          </span>
        ))}
        {column.href && shown.length > 0 && <span className="text-sun">Click to see who</span>}
      </span>
    </>
  );
  // Nothing to look up behind an empty column.
  const href = shown.length > 0 ? column.href : undefined;
  const className = "group relative flex h-full min-w-0 flex-1 justify-center rounded-t hover:bg-accent-soft";
  return href ? (
    <Link href={href} prefetch={false} tabIndex={-1} className={className}>
      {inside}
    </Link>
  ) : (
    <span className={className}>{inside}</span>
  );
}

function ColumnTable({
  title,
  series,
  columns,
  format,
}: {
  title: string;
  series: string[];
  columns: ChartColumn[];
  format: (value: number) => string;
}) {
  return (
    <details>
      <summary className="link cursor-pointer py-1 text-sm">Show as a table</summary>
      <div className="mt-2 max-h-80 overflow-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-3">
                Starting
              </th>
              {series.map((name) => (
                <th key={name} scope="col" className="py-2 pr-3 text-right">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Newest first: that's the row people come for. */}
            {[...columns].reverse().map((column) => (
              <tr key={column.label} className="border-b border-line">
                <th scope="row" className="py-2 pr-3 font-normal">
                  {column.href && column.values.some((value) => value > 0) ? (
                    <Link href={column.href} prefetch={false} className="link">
                      {column.label}
                    </Link>
                  ) : (
                    column.label
                  )}
                </th>
                {series.map((name, i) => (
                  <td key={name} className="py-2 pr-3 text-right tabular-nums">
                    {format(column.values[i] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export type BarRow = { label: string; value: number; shown: string; detail?: string; href?: string };

/** Horizontal bars with the figure written out, so no separate table is needed. */
export function BarList({ rows }: { rows: BarRow[] }) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const inside = (
          <>
            <span className="flex items-baseline justify-between gap-3">
              <span className={`min-w-0 break-words ${row.href ? "link" : ""}`}>{row.label}</span>
              <span className="font-bold tabular-nums whitespace-nowrap">{row.shown}</span>
            </span>
            <span className="block h-3" aria-hidden="true">
              <span
                className="block h-full rounded-r bg-chart-1"
                style={{ width: max > 0 ? `${(row.value / max) * 100}%` : 0, minWidth: row.value > 0 ? 3 : 0 }}
              />
            </span>
            {row.detail && <span className="text-sm leading-snug text-muted">{row.detail}</span>}
          </>
        );
        return (
          <li key={row.label}>
            {row.href ? (
              <Link href={row.href} prefetch={false} className="flex flex-col gap-1 rounded hover:bg-accent-soft">
                {inside}
              </Link>
            ) : (
              <div className="flex flex-col gap-1">{inside}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
