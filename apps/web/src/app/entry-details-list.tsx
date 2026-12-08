import { DETAIL_FIELDS, type EntryInfo } from "@app/shared";

/** The details that are filled in, as a small list; nothing when none are. */
export function EntryDetailsList({ info, className = "" }: { info: EntryInfo; className?: string }) {
  const filled = DETAIL_FIELDS.flatMap((field) => {
    const value = info[field.key];
    return value ? [{ ...field, value }] : [];
  });
  if (filled.length === 0) {
    return null;
  }
  return (
    <dl className={`flex flex-col gap-1 ${className}`}>
      {filled.map((field) => (
        <div key={field.key} className="flex flex-wrap gap-x-2">
          <dt className="text-muted">{field.short}:</dt>
          <dd className="font-serif">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}
