/**
 * "Let them know": emailing the person a wish names an invitation to see
 * that one heirloom, and emailing album invites. The send-invite Edge
 * Function checks everything and sends; see the entry_invites migration.
 * Shared by the app and the website.
 */
import { FunctionsHttpError } from "@supabase/supabase-js";

import type { AppSupabaseClient } from "./client";
import type { Wish } from "./wishes";

/** An heirloom's invite, for its owner. */
export type EntryInvite = {
  id: string;
  recipientName: string;
  email: string;
  /** Who the wish named when the email was sent. */
  wishRecipient: string;
  sentAt: string;
  expiresAt: string;
  acceptedAt: string | null;
};

/** The email as it reads, without its private links. */
export type EmailPreview = { subject: string; text: string };

export type HeirloomEmail = { entryId: string; email: string; ownerName: string; recipientName: string };
export type AlbumEmail = { inviteId: string; email: string };

export type HeirloomInviteStatus = "valid" | "viewer" | "own" | "used" | "expired";

export type SharedHeirloom = { entryId: string; title: string | null; ownerName: string };

/** Only a wish that passes it to a named person can be shared this way. */
export function canLetThemKnow(wish: Wish | null): wish is Wish & { recipient: string } {
  return !!wish?.recipient && (wish.action === "pass_on" || wish.action === "keep_in_family");
}

/** "Sarah, my granddaughter" -> "Sarah": a first guess for "Dear ...". */
export function greetingName(recipient: string): string {
  return (recipient.split(/[,(]/)[0] ?? "").trim().slice(0, 80);
}

/** True once the link ran out without being opened. */
export function isEntryInviteExpired(invite: EntryInvite, now = new Date()): boolean {
  return !invite.acceptedAt && new Date(invite.expiresAt).getTime() < now.getTime();
}

/** "Sarah has seen it", or when it was sent. */
export function describeEntryInvite(invite: EntryInvite): string {
  if (invite.acceptedAt) {
    return `${invite.recipientName} has opened it`;
  }
  const date = (iso: string) => new Date(iso).toLocaleDateString();
  return isEntryInviteExpired(invite)
    ? `Sent to ${invite.recipientName} on ${date(invite.sentAt)}, but the link ran out before it was opened`
    : `Sent to ${invite.recipientName} on ${date(invite.sentAt)}, not opened yet`;
}

/** Who can see the wish, in one line for its owner. */
export function wishAudience(wish: Wish, invite: EntryInvite | null): string {
  const named = invite && canLetThemKnow(wish) && invite.wishRecipient === wish.recipient && !isEntryInviteExpired(invite);
  if (wish.family_can_see) {
    return named
      ? `${invite.recipientName} and family you share with can see this wish.`
      : "Family you share with can see this wish.";
  }
  if (named) {
    return `Only you and ${invite.recipientName} can see this wish.`;
  }
  return "Only you can see this wish.";
}

/** The owner's invite for an heirloom, or null. Throws a safe-to-show Error. */
export async function getEntryInvite(client: AppSupabaseClient, entryId: string): Promise<EntryInvite | null> {
  const { data, error } = await client
    .from("entry_invites")
    .select("id, recipient_name, email, wish_recipient, sent_at, expires_at, accepted_at")
    .eq("entry_id", entryId)
    .not("sent_at", "is", null)
    .maybeSingle();
  if (error) {
    throw new Error(`Loading who it's shared with failed: ${error.message}`);
  }
  return data
    ? {
        id: data.id,
        recipientName: data.recipient_name,
        email: data.email,
        wishRecipient: data.wish_recipient,
        sentAt: data.sent_at,
        expiresAt: data.expires_at,
        acceptedAt: data.accepted_at,
      }
    : null;
}

/** Ends the person's access, or cancels a link not opened yet. Throws a safe-to-show Error. */
export async function stopSharingEntry(client: AppSupabaseClient, inviteId: string): Promise<void> {
  const { error } = await client.from("entry_invites").delete().eq("id", inviteId);
  if (error) {
    throw new Error(`That didn't work: ${error.message}`);
  }
}

async function callSendInvite(client: AppSupabaseClient, body: Record<string, unknown>): Promise<EmailPreview> {
  const { data, error } = await client.functions.invoke<EmailPreview>("send-invite", { body });
  if (error || !data) {
    if (error instanceof FunctionsHttpError) {
      // The function returns { error: "<message for the user>" }.
      const reply: unknown = await error.context.json().catch(() => null);
      if (reply && typeof reply === "object" && "error" in reply && typeof reply.error === "string") {
        throw new Error(reply.error);
      }
    }
    throw new Error("The email couldn't be sent. Check your connection and try again.");
  }
  return data;
}

/** The email exactly as it would be sent; nothing is sent or saved. */
export function previewHeirloomEmail(client: AppSupabaseClient, email: HeirloomEmail): Promise<EmailPreview> {
  return callSendInvite(client, { ...email, kind: "heirloom", preview: true });
}

export async function sendHeirloomEmail(client: AppSupabaseClient, email: HeirloomEmail): Promise<void> {
  await callSendInvite(client, { ...email, kind: "heirloom" });
}

/** The same two steps for an album invite made on "Share with family". */
export function previewAlbumEmail(client: AppSupabaseClient, email: AlbumEmail): Promise<EmailPreview> {
  return callSendInvite(client, { ...email, kind: "album", preview: true });
}

export async function sendAlbumEmail(client: AppSupabaseClient, email: AlbumEmail): Promise<void> {
  await callSendInvite(client, { ...email, kind: "album" });
}

/** What an emailed link says, for the signed-in user; null if it isn't valid. */
export async function getHeirloomInvite(
  client: AppSupabaseClient,
  token: string,
): Promise<{ ownerName: string; status: HeirloomInviteStatus; entryId: string | null } | null> {
  const { data, error } = await client.rpc("get_entry_invite", { invite_token: token });
  if (error) {
    throw new Error(`Opening the link failed: ${error.message}`);
  }
  const row = ((data ?? []) as { owner_name: string; status: HeirloomInviteStatus; entry_id: string | null }[])[0];
  return row ? { ownerName: row.owner_name, status: row.status, entryId: row.entry_id } : null;
}

/** Accepts an emailed link. Returns the heirloom's id. Throws a safe-to-show Error. */
export async function acceptHeirloomInvite(client: AppSupabaseClient, token: string): Promise<string> {
  const { data, error } = await client.rpc("accept_entry_invite", { invite_token: token });
  if (error || typeof data !== "string") {
    throw new Error(error?.message ?? "Opening the link failed. Try again.");
  }
  return data;
}

/** Heirlooms people have shared with the signed-in user one by one. */
export async function listSharedHeirlooms(client: AppSupabaseClient): Promise<SharedHeirloom[]> {
  const { data, error } = await client.rpc("shared_heirlooms");
  if (error) {
    throw new Error(`Loading shared heirlooms failed: ${error.message}`);
  }
  return ((data ?? []) as { entry_id: string; title: string | null; owner_name: string }[]).map((row) => ({
    entryId: row.entry_id,
    title: row.title,
    ownerName: row.owner_name,
  }));
}

/** "Teacup, from Grandma Rose" */
export function sharedHeirloomLabel(heirloom: SharedHeirloom): string {
  return `${heirloom.title ?? "An heirloom"}, from ${heirloom.ownerName}`;
}

/** The "don't email me again" button. False if the link isn't known. */
export async function stopEmails(client: AppSupabaseClient, token: string): Promise<boolean> {
  const { data, error } = await client.rpc("stop_emails", { token });
  if (error) {
    throw new Error("That didn't work. Try again.");
  }
  return data === true;
}
