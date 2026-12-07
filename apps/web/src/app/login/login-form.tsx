"use client";

import { useActionState } from "react";

import { authenticate, type LoginState } from "./actions";

const initialState: LoginState = { message: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(authenticate, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-3 w-full max-w-sm">
      <input
        name="email"
        type="email"
        placeholder="Email"
        autoComplete="email"
        required
        className="border border-gray-300 rounded px-3 py-2"
      />
      <input
        name="password"
        type="password"
        placeholder="Password"
        autoComplete="current-password"
        required
        className="border border-gray-300 rounded px-3 py-2"
      />
      <button
        type="submit"
        name="intent"
        value="sign-in"
        disabled={pending}
        className="border rounded px-3 py-2"
      >
        Sign in
      </button>
      <button
        type="submit"
        name="intent"
        value="sign-up"
        disabled={pending}
        className="border rounded px-3 py-2"
      >
        Create account
      </button>
      {pending && <p>Working...</p>}
      {state.message && <p>{state.message}</p>}
    </form>
  );
}
