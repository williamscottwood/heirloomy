"use client";

import Link from "next/link";
import { useActionState } from "react";

import { authenticate, type LoginState } from "./actions";

const initialState: LoginState = { message: null };

/**
 * A compact sign-in form that sits under the intro paragraph: email and
 * password side by side, both buttons on one row. Fields keep their full
 * height so they stay easy to tap.
 */
export function LoginForm({ next = null }: { next?: string | null }) {
  const [state, formAction, pending] = useActionState(authenticate, initialState);

  return (
    <form
      action={formAction}
      className="mt-2 flex flex-col gap-3 border-t border-line pt-5"
      aria-labelledby="sign-in"
    >
      <h2 id="sign-in" className="font-display text-xl font-bold">
        {next ? "Sign in, or create a free account, to see the album shared with you" : "Sign in to your album"}
      </h2>
      {next && <input type="hidden" name="next" value={next} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sr-only" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          required
          className="input"
        />
        <label className="sr-only" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          required
          className="input"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" name="intent" value="sign-in" disabled={pending} className="btn">
          Sign in
        </button>
        <span className="text-muted">or</span>
        <button
          type="submit"
          name="intent"
          value="sign-up"
          disabled={pending}
          className="btn btn-secondary"
        >
          Create account
        </button>
        {pending && <span className="text-muted">Working...</span>}
      </div>
      {state.message && <p role="status">{state.message}</p>}
      <Link
        href={next ? `/forgot-password?next=${encodeURIComponent(next)}` : "/forgot-password"}
        className="link self-start"
      >
        Forgot password?
      </Link>
    </form>
  );
}
