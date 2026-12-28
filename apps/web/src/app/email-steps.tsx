"use client";

import type { EmailPreview } from "@app/shared";
import { useState, useTransition } from "react";

export type EmailResult = EmailPreview | { message: string };

/**
 * Sending an invitation in two steps: fill in the fields, then see the exact
 * email before pressing Send. Nothing is sent from the first step.
 */
export function EmailSteps({
  children,
  run,
  to,
  note,
  onSent,
  onCancel,
}: {
  /** The fields; kept filled in when going back from the email. */
  children: React.ReactNode;
  run: (preview: boolean) => Promise<EmailResult>;
  to: string;
  /** Said beside Send, e.g. what the person will be able to see. */
  note?: React.ReactNode;
  onSent: () => void;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState<EmailPreview | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function go(preview: boolean) {
    setMessage(null);
    startTransition(async () => {
      const result = await run(preview).catch(() => ({ message: "That didn't work. Check your connection and try again." }));
      if ("message" in result) {
        setMessage(result.message);
      } else if (preview) {
        setEmail(result);
      } else {
        onSent();
      }
    });
  }

  const problem = message && (
    <p role="alert" className="text-red-800">
      {message}
    </p>
  );

  if (email) {
    return (
      <div className="flex flex-col gap-3 border-l-4 border-accent pl-4">
        <p className="font-display text-xl font-bold">Ready to send?</p>
        <div className="card flex flex-col gap-2 p-4">
          <p className="wrap-anywhere">
            <span className="text-muted">To:</span> {to.trim()}
          </p>
          <p>
            <span className="text-muted">Subject:</span> {email.subject}
          </p>
          <p className="border-t border-line pt-3 whitespace-pre-line wrap-anywhere">{email.text}</p>
        </div>
        {note && <p>{note}</p>}
        {problem}
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className="btn" disabled={pending} onClick={() => go(false)}>
            {pending ? "Sending…" : "Send"}
          </button>
          <button
            type="button"
            className="link"
            disabled={pending}
            onClick={() => {
              setEmail(null);
              setMessage(null);
            }}
          >
            Change something
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 border-l-4 border-accent pl-4"
      onSubmit={(event) => {
        event.preventDefault();
        go(true);
      }}
    >
      {children}
      {problem}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "One moment…" : "See the email"}
        </button>
        <button type="button" className="link" onClick={onCancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** One labelled text box of the form. */
export function EmailField({
  label,
  value,
  onChange,
  ...input
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email";
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted">{label}</span>
      <input
        type="text"
        autoComplete="off"
        required
        className="input"
        {...input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
