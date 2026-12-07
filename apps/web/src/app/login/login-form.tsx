"use client";

import { useActionState } from "react";

import { authenticate, type LoginState } from "./actions";

const initialState: LoginState = { message: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(authenticate, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4 w-full">
      <input
        name="email"
        type="email"
        placeholder="Email"
        autoComplete="email"
        required
        className="input"
      />
      <input
        name="password"
        type="password"
        placeholder="Password"
        autoComplete="current-password"
        required
        className="input"
      />
      <button
        type="submit"
        name="intent"
        value="sign-in"
        disabled={pending}
        className="btn"
      >
        Sign in
      </button>
      <button
        type="submit"
        name="intent"
        value="sign-up"
        disabled={pending}
        className="btn btn-secondary"
      >
        Create account
      </button>
      {pending && <p className="text-muted">Working...</p>}
      {state.message && <p>{state.message}</p>}
    </form>
  );
}
