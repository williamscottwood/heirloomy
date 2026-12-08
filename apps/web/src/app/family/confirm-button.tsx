"use client";

/**
 * A small submit button that asks first ("Remove Sarah?"). Used inside a
 * form whose action does the work.
 */
export function ConfirmSubmit({ label, question, className = "link" }: { label: string; question: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
