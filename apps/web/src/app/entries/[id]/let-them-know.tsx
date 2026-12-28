"use client";

import {
  MAX_SHARING_NAME_LENGTH,
  describeEntryInvite,
  greetingName,
  isEntryInviteExpired,
  type EntryInvite,
} from "@app/shared";
import { useState } from "react";

import { EmailField, EmailSteps } from "../../email-steps";
import { ConfirmSubmit } from "../../family/confirm-button";

import { emailHeirloom, stopSharingHeirloom } from "./invite-actions";

/**
 * Under the owner's wish: email the person it names an invitation to see
 * this one heirloom, then see whether they opened it, or stop sharing.
 */
export function LetThemKnow({
  entryId,
  recipient,
  savedOwnerName,
  invite,
}: {
  entryId: string;
  /** Who the wish names; null if it names no one who can be invited. */
  recipient: string | null;
  savedOwnerName: string | null;
  invite: EntryInvite | null;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [recipientName, setRecipientName] = useState(() => greetingName(recipient ?? ""));
  const [ownerName, setOwnerName] = useState(savedOwnerName ?? "");

  const canSend = recipient !== null && (!invite || isEntryInviteExpired(invite));

  if (open && canSend) {
    return (
      <EmailSteps
        to={email}
        run={(preview) => emailHeirloom({ entryId, email, ownerName, recipientName }, preview)}
        onSent={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        note={`${recipientName.trim()} will be able to see this heirloom, hear its recordings and read your wish for it, but nothing else in your album.`}
      >
        <EmailField
          label="Their email address"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="e.g. sarah@example.com"
          maxLength={254}
        />
        <EmailField
          label="Their name"
          value={recipientName}
          onChange={setRecipientName}
          maxLength={MAX_SHARING_NAME_LENGTH}
        />
        <EmailField
          label="Your name, as they know you"
          value={ownerName}
          onChange={setOwnerName}
          placeholder="e.g. Grandma Rose"
          maxLength={MAX_SHARING_NAME_LENGTH}
        />
      </EmailSteps>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {invite && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p>
            {describeEntryInvite(invite)}. <span className="text-sm text-muted wrap-anywhere">{invite.email}</span>
          </p>
          <form action={stopSharingHeirloom.bind(null, invite.id, entryId)}>
            <ConfirmSubmit
              label="Stop sharing"
              question={`Stop sharing this heirloom with ${invite.recipientName}? The link in the email will stop working.`}
            />
          </form>
        </div>
      )}
      {invite && recipient && recipient !== invite.wishRecipient && !canSend && (
        <p className="text-sm text-muted">
          Your wish now names someone else, so {invite.recipientName} can&rsquo;t see it. To let{" "}
          {greetingName(recipient) || "them"} know, stop sharing with {invite.recipientName} first.
        </p>
      )}
      {canSend && (
        <button type="button" className="link self-start" onClick={() => setOpen(true)}>
          {invite ? "Send a new email" : `Let ${greetingName(recipient) || "them"} know by email`}
        </button>
      )}
    </div>
  );
}
