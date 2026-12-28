"use client";

import { MIN_PASSWORD_LENGTH } from "@app/shared";
import Link from "next/link";
import { useActionState, useState } from "react";

import { resetPassword, type ResetState } from "./actions";

const initialState: ResetState = { message: null, verified: false, linkFailed: false };

export function ResetForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPassword.bind(null, token), initialState);
  // Controlled, so the password stays in the box when something needs fixing.
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);

  if (state.linkFailed) {
    return (
      <>
        <p role="alert" className="text-lg">
          {state.message}
        </p>
        <Link href="/forgot-password" className="btn self-start">
          Get a new link
        </Link>
      </>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-muted">New password (at least {MIN_PASSWORD_LENGTH} characters)</span>
        <input
          name="password"
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          minLength={MIN_PASSWORD_LENGTH}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="input"
        />
      </label>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={shown}
          onChange={(event) => setShown(event.target.checked)}
          className="h-6 w-6 shrink-0 accent-accent"
        />
        Show password
      </label>
      {state.message && (
        <p role="alert" className="text-red-800">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn self-start" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      <p className="text-sm text-muted">You&rsquo;ll be signed in here, and signed out everywhere else.</p>
    </form>
  );
}
