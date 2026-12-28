// The one place that talks to the email provider (Resend), so it can be
// swapped by editing this file. Needs the RESEND_API_KEY secret.

const FROM = "Heirloomy <invitations@mail.heirloomy.com>";

export class EmailError extends Error {}

export function canSendEmail(): boolean {
  return Boolean(Deno.env.get("RESEND_API_KEY"));
}

export async function sendEmail(email: {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** The same key within 24 hours sends only once. */
  idempotencyKey: string;
}): Promise<void> {
  const { idempotencyKey, to, ...content } = email;
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from: FROM, to: [to], ...content }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    throw new EmailError(`Resend couldn't be reached: ${String(err)}`);
  }
  if (!response.ok) {
    // Only the kind of error: the message can repeat the address.
    const body = (await response.json().catch(() => null)) as { name?: string } | null;
    throw new EmailError(`Resend answered ${response.status} ${body?.name ?? ""}`);
  }
}
