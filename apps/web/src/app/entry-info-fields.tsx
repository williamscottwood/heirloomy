"use client";

import {
  DETAIL_FIELDS,
  MAX_DETAIL_LENGTH,
  MAX_TITLE_LENGTH,
  TITLE_PLACEHOLDER,
  hasDetails,
  type EntryInfo,
} from "@app/shared";
import { useState } from "react";

/** The optional one-line title, shown above the story on New and Edit. */
export function TitleField({
  info,
  onChange,
  disabled,
}: {
  info: EntryInfo;
  onChange: (info: EntryInfo) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted">
        Title <span className="text-sm">(optional)</span>
      </span>
      <input
        type="text"
        value={info.title ?? ""}
        onChange={(event) => onChange({ ...info, title: event.target.value })}
        placeholder={TITLE_PLACEHOLDER}
        maxLength={MAX_TITLE_LENGTH}
        readOnly={disabled}
        className="input font-serif text-xl"
      />
    </label>
  );
}

/**
 * "Add details": who it first belonged to, roughly when, where it came from.
 * Tucked away behind a link until asked for; already open when any detail
 * is filled in.
 */
export function DetailsFields({
  info,
  onChange,
  disabled,
}: {
  info: EntryInfo;
  onChange: (info: EntryInfo) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(() => hasDetails(info));

  if (!open) {
    return (
      <button type="button" className="link self-start" onClick={() => setOpen(true)} aria-expanded={false}>
        + Add details
      </button>
    );
  }

  return (
    <fieldset className="flex flex-col gap-3 border-l-4 border-line pl-4">
      <legend className="sr-only">Details</legend>
      {DETAIL_FIELDS.map((field) => (
        <label key={field.key} className="flex flex-col gap-1">
          <span className="text-muted">{field.label}</span>
          <input
            type="text"
            value={info[field.key] ?? ""}
            onChange={(event) => onChange({ ...info, [field.key]: event.target.value })}
            placeholder={field.placeholder}
            maxLength={MAX_DETAIL_LENGTH}
            readOnly={disabled}
            className="input"
          />
        </label>
      ))}
    </fieldset>
  );
}
