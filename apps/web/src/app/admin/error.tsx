"use client";

/** Shown if the figures can't be loaded. */
export default function AdminError() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-4 px-6 py-12 text-center">
      <h1 className="font-display text-3xl font-bold">The figures couldn&rsquo;t be loaded</h1>
      <p>Check your connection and try again.</p>
      <button type="button" className="btn" onClick={() => window.location.reload()}>
        Try again
      </button>
    </main>
  );
}
