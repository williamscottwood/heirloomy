// Emails an invitation: to see one heirloom ("Let them know" on a wish) or a
// whole album ("Share with family"). POST JSON with the user's session:
//   { kind: "heirloom", entryId, email, ownerName, recipientName, preview? }
//   { kind: "album", inviteId, email, preview? }
// With preview, nothing is sent or saved. Returns { subject, text } (private
// links left out) or { error } with a message that is safe to show.

import { createClient } from "npm:@supabase/supabase-js@2";

import { canSendEmail, sendEmail } from "../_shared/email.ts";
import { corsHeaders, json, publishableKey, secretKey } from "../_shared/http.ts";
import { albumEmail, heirloomEmail, type InviteEmail } from "../_shared/invite-email.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\.]{2,}$/;
const MAX_NAME_LENGTH = 80;

/** Something the user can put right; the message is shown to them. */
class UserError extends Error {}

/**
 * A name for the email. No links or line breaks: the names are the only part
 * of the email a sender chooses.
 */
function cleanName(value: unknown, missing: string): string {
  const name = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!name) throw new UserError(missing);
  if (name.length > MAX_NAME_LENGTH) throw new UserError(`Keep names under ${MAX_NAME_LENGTH} characters.`);
  if (/[/\\@<>\p{C}]|www\.|[\p{L}\p{N}-]{2,}\.\p{L}{2,}/iu.test(name)) {
    throw new UserError("Names can't contain links or symbols like / and @.");
  }
  return name;
}

function cleanEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL.test(email)) {
    throw new UserError("Check the email address, e.g. sarah@example.com.");
  }
  return email;
}

function cleanId(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new UserError("Refresh the page and try again.");
  return value;
}

/** Database messages raised on purpose (P0001) are written for the user. */
function databaseError(error: { code?: string; message: string }): Error {
  return error.code === "P0001" ? new UserError(error.message) : new Error(error.message);
}

const shown = (email: InviteEmail) => ({ subject: email.subject, text: email.text });

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  const reply = (body: Record<string, unknown>, status = 200) => json(body, status, cors);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") {
    return reply({ error: "Method not allowed" }, 405);
  }

  // Who is calling? Verify the session token; never trust the client.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return reply({ error: "Sign in first." }, 401);
  }
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  // Reads as the user, so Row Level Security applies.
  const asUser = createClient(url, publishableKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data, error } = await asUser.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) {
    return reply({ error: "Your session has expired. Sign in again." }, 401);
  }

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const preview = body?.preview === true;
    if (!preview && !canSendEmail()) {
      throw new UserError("Emails aren't set up yet. Try again another day.");
    }
    const admin = createClient(url, secretKey(), { auth: { persistSession: false } });
    const hidden = "(a private link, only in the email)";

    if (body?.kind === "heirloom") {
      const entryId = cleanId(body.entryId);
      const to = cleanEmail(body.email);
      const from = cleanName(body.ownerName, "Add your name as they know you, e.g. Grandma Rose.");
      const recipient = cleanName(body.recipientName, "Add their name.");
      const names = { from, to: recipient };
      const example = privateLinksHidden(heirloomEmail(names, "TOKEN", "STOP"), hidden);
      if (preview) return reply(shown(example));

      const { data: rows, error: makeError } = await admin.rpc("create_entry_invite", {
        for_user: userId,
        for_entry: entryId,
        to_email: to,
        from_name: from,
        to_name: recipient,
      });
      if (makeError) throw databaseError(makeError);
      const made = (rows as { invite_id: string; invite_token: string; stop_token: string }[])[0];
      try {
        await sendEmail({
          to,
          ...heirloomEmail(names, made.invite_token, made.stop_token),
          idempotencyKey: `heirloom-${made.invite_id}`,
        });
      } catch (err) {
        await admin.from("entry_invites").delete().eq("id", made.invite_id);
        throw err;
      }
      const { error: sentError } = await admin
        .from("entry_invites")
        .update({ sent_at: new Date().toISOString() })
        .eq("id", made.invite_id);
      if (sentError) throw new Error(sentError.message);
      return reply(shown(example));
    }

    if (body?.kind === "album") {
      const to = cleanEmail(body.email);
      const { data: invite, error: readError } = await asUser
        .from("album_invites")
        .select("id, token, owner_name, invitee_name, expires_at, accepted_at")
        .eq("id", cleanId(body.inviteId))
        .eq("owner_id", userId)
        .maybeSingle();
      if (readError) throw new Error(readError.message);
      if (!invite || invite.accepted_at || new Date(invite.expires_at).getTime() < Date.now()) {
        throw new UserError("That invite can't be used any more. Make a new one.");
      }
      const names = {
        from: cleanName(invite.owner_name, "Add your name."),
        to: invite.invitee_name ? cleanName(invite.invitee_name, "") : null,
      };
      const example = privateLinksHidden(albumEmail(names, "TOKEN", "STOP"), hidden);
      if (preview) return reply(shown(example));

      const { data: stopToken, error: logError } = await admin.rpc("log_email", { for_user: userId, to_email: to });
      if (logError) throw databaseError(logError);
      await sendEmail({
        to,
        ...albumEmail(names, invite.token, stopToken as string),
        idempotencyKey: `album-${stopToken}`,
      });
      return reply(shown(example));
    }

    throw new UserError("Refresh the page and try again.");
  } catch (err) {
    if (err instanceof UserError) {
      return reply({ error: err.message }, 400);
    }
    console.error("send-invite failed", { userId, error: String(err) });
    return reply({ error: "The email couldn't be sent. Try again in a few minutes." }, 502);
  }
});

/** The email as shown on screen: its private links replaced by a note. */
function privateLinksHidden(email: InviteEmail, note: string): InviteEmail {
  return { ...email, text: email.text.replace(/https:\/\/\S+\/(TOKEN|STOP)/g, note) };
}
