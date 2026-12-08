"use client";

import type { ComponentProps } from "react";

/**
 * A <select> that submits its form as soon as a choice is made, so the album
 * re-sorts or re-filters without an extra button press. Without JavaScript it
 * still works through the form's Search button.
 */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(event) => event.currentTarget.form?.requestSubmit()} />;
}
