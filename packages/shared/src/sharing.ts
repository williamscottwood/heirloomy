/**
 * Family sharing, view-only. The owner makes an invite link and sends it
 * themselves; a signed-in relative accepts it (accept_album_invite) and can
 * then read the owner's album. Tables: album_invites, album_members (see
 * the 20261215000000_family_sharing migration). Shared by app and website.
 */
import type { AppSupabaseClient } from "./client";

/** Where invite links point: the website, which handles signing up. */
export const SITE_URL = "https://www.heirloomy.com";

export const MAX_SHARING_NAME_LENGTH = 80;

/** How long an invite link works, as said on screen. */
export const INVITE_LIFETIME_TEXT = "14 days";

/** An invite link the owner has made and not yet seen used. */
export type AlbumInvite = {
  id: string;
  token: string;
  ownerName: string;
  inviteeName: string | null;
  expiresAt: string;
  createdAt: string;
};

/** One person who can view one album. */
export type AlbumMember = {
  ownerId: string;
  memberId: string;
  /** How the family knows the owner, e.g. "Grandma Rose". */
  ownerName: string;
  /** Who the invite was for, if the owner said. */
  memberName: string | null;
  /** The email the relative signed in with. */
  memberEmail: string | null;
  createdAt: string;
};

/** What an invite link says before accepting it. */
export type InviteStatus = "valid" | "member" | "own" | "used" | "expired";

type InviteRow = {
  id: string;
  token: string;
  owner_name: string;
  invitee_name: string | null;
  expires_at: string;
  created_at: string;
};

type MemberRow = {
  owner_id: string;
  member_id: string;
  owner_name: string;
  member_name: string | null;
  member_email: string | null;
  created_at: string;
};

const INVITE_COLUMNS = "id, token, owner_name, invitee_name, expires_at, created_at";
const MEMBER_COLUMNS = "owner_id, member_id, owner_name, member_name, member_email, created_at";

function toInvite(row: InviteRow): AlbumInvite {
  return {
    id: row.id,
    token: row.token,
    ownerName: row.owner_name,
    inviteeName: row.invitee_name,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

function toMember(row: MemberRow): AlbumMember {
  return {
    ownerId: row.owner_id,
    memberId: row.member_id,
    ownerName: row.owner_name,
    memberName: row.member_name,
    memberEmail: row.member_email,
    createdAt: row.created_at,
  };
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
}

/** "Grandma Rose's album" */
export function albumTitle(ownerName: string): string {
  return `${ownerName}’s album`;
}

/** The link a relative opens to accept an invite. */
export function inviteUrl(token: string, origin: string = SITE_URL): string {
  return `${origin.replace(/\/$/, "")}/join/${encodeURIComponent(token)}`;
}

/** True once the link can no longer be used. */
export function isInviteExpired(invite: Pick<AlbumInvite, "expiresAt">, now = new Date()): boolean {
  return new Date(invite.expiresAt).getTime() < now.getTime();
}

/** Who the member is, for the owner's list: the name given, else their email. */
export function memberLabel(member: AlbumMember): string {
  return member.memberName ?? member.memberEmail ?? "A relative";
}

/** Returns an error message for the user, or null if the names are fine. */
export function validateInviteNames(names: { ownerName: string; inviteeName: string | null }): string | null {
  const ownerName = clean(names.ownerName);
  if (!ownerName) {
    return "Add your name as your family knows you, e.g. Grandma Rose.";
  }
  if (ownerName.length > MAX_SHARING_NAME_LENGTH || (clean(names.inviteeName)?.length ?? 0) > MAX_SHARING_NAME_LENGTH) {
    return `Keep names under ${MAX_SHARING_NAME_LENGTH} characters.`;
  }
  return null;
}

/**
 * Makes a new invite link for the signed-in user's album. Throws an Error
 * with a message that is safe to show the user.
 */
export async function createInvite(
  client: AppSupabaseClient,
  names: { ownerName: string; inviteeName: string | null },
): Promise<AlbumInvite> {
  const invalid = validateInviteNames(names);
  if (invalid) {
    throw new Error(invalid);
  }
  const { data, error } = await client
    .from("album_invites")
    .insert({ owner_name: clean(names.ownerName), invitee_name: clean(names.inviteeName) })
    .select(INVITE_COLUMNS)
    .single();
  if (error || !data) {
    throw new Error(`Making the invite failed: ${error?.message ?? "nothing returned"}`);
  }
  return toInvite(data as InviteRow);
}

/**
 * The owner's invites not used yet (expired ones included, to cancel),
 * newest first. Throws an Error with a message that is safe to show the user.
 */
export async function listOpenInvites(client: AppSupabaseClient, ownerId: string): Promise<AlbumInvite[]> {
  const { data, error } = await client
    .from("album_invites")
    .select(INVITE_COLUMNS)
    .eq("owner_id", ownerId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error(`Loading your invites failed: ${error.message}`);
  }
  return ((data ?? []) as InviteRow[]).map(toInvite);
}

/** The name the owner used on their latest invite, to fill in next time. */
export async function lastOwnerName(client: AppSupabaseClient, ownerId: string): Promise<string | null> {
  const { data } = await client
    .from("album_invites")
    .select("owner_name")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { owner_name: string } | null)?.owner_name ?? null;
}

/** Cancels an invite (the link stops working). Throws a safe-to-show Error. */
export async function cancelInvite(client: AppSupabaseClient, inviteId: string): Promise<void> {
  const { error } = await client.from("album_invites").delete().eq("id", inviteId);
  if (error) {
    throw new Error(`Cancelling the invite failed: ${error.message}`);
  }
}

/** People who can view this owner's album, oldest first. Throws a safe-to-show Error. */
export async function listAlbumMembers(client: AppSupabaseClient, ownerId: string): Promise<AlbumMember[]> {
  const { data, error } = await client
    .from("album_members")
    .select(MEMBER_COLUMNS)
    .eq("owner_id", ownerId)
    .order("created_at");
  if (error) {
    throw new Error(`Loading your family failed: ${error.message}`);
  }
  return ((data ?? []) as MemberRow[]).map(toMember);
}

/** Albums shared with this user, by owner name. Throws a safe-to-show Error. */
export async function listFamilyAlbums(client: AppSupabaseClient, memberId: string): Promise<AlbumMember[]> {
  const { data, error } = await client
    .from("album_members")
    .select(MEMBER_COLUMNS)
    .eq("member_id", memberId)
    .order("owner_name");
  if (error) {
    throw new Error(`Loading family albums failed: ${error.message}`);
  }
  return ((data ?? []) as MemberRow[]).map(toMember);
}

/**
 * Ends a membership: the owner removing someone, or a member leaving.
 * Throws an Error with a message that is safe to show the user.
 */
export async function removeAlbumMember(
  client: AppSupabaseClient,
  membership: { ownerId: string; memberId: string },
): Promise<void> {
  const { error } = await client
    .from("album_members")
    .delete()
    .eq("owner_id", membership.ownerId)
    .eq("member_id", membership.memberId);
  if (error) {
    throw new Error(`That didn’t work: ${error.message}`);
  }
}

/**
 * What an invite link says, for the signed-in user: the owner's name and
 * whether it can be used. Null if the link isn't valid at all.
 */
export async function getInvite(
  client: AppSupabaseClient,
  token: string,
): Promise<{ ownerName: string; status: InviteStatus } | null> {
  const { data, error } = await client.rpc("get_album_invite", { invite_token: token });
  if (error) {
    throw new Error(`Opening the invite failed: ${error.message}`);
  }
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as { owner_name: string; status: InviteStatus }[];
  const row = rows[0];
  return row ? { ownerName: row.owner_name, status: row.status } : null;
}

/**
 * Accepts an invite for the signed-in user. Returns the album owner's id.
 * Throws an Error with a message that is safe to show the user (the
 * database explains expired or used links).
 */
export async function acceptInvite(client: AppSupabaseClient, token: string): Promise<string> {
  const { data, error } = await client.rpc("accept_album_invite", { invite_token: token });
  if (error || typeof data !== "string") {
    throw new Error(error?.message ?? "Accepting the invite failed. Try again.");
  }
  return data;
}
