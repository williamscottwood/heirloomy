"use client";

import { INVITE_LIFETIME_TEXT, MAX_SHARING_NAME_LENGTH, inviteUrl } from "@app/shared";
import { useState, useTransition } from "react";

import { makeInvite } from "./actions";
import { EmailInvite } from "./email-invite";

/**
 * "Invite someone": the owner's name as the family knows them, who it's
 * for (optional), then a link to copy or email. The link is built from this
 * site's own address, so it works on localhost while testing too.
 */
export function InviteMaker({ savedOwnerName }: { savedOwnerName: string | null }) {
  const [open, setOpen] = useState(false);
  const [ownerName, setOwnerName] = useState(savedOwnerName ?? "");
  const [inviteeName, setInviteeName] = useState("");
  const [made, setMade] = useState<{ id: string; link: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button type="button" className="btn self-start" onClick={() => setOpen(true)}>
        Invite someone
      </button>
    );
  }

  if (made) {
    return (
      <div className="flex flex-col gap-3 border-l-4 border-accent pl-4">
        <p className="font-display text-xl font-bold">Your invite link is ready</p>
        <p>
          Send it to {inviteeName.trim() || "your relative"} by email or text. It works once, for{" "}
          {INVITE_LIFETIME_TEXT}.
        </p>
        <CopyableLink link={made.link} ownerName={ownerName.trim()} />
        <EmailInvite inviteId={made.id} />
        <button
          type="button"
          className="link self-start"
          onClick={() => {
            setMade(null);
            setInviteeName("");
          }}
        >
          Invite someone else
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 border-l-4 border-accent pl-4"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const result = await makeInvite({ ownerName, inviteeName: inviteeName.trim() || null });
          if ("token" in result) {
            setMade({ id: result.id, link: inviteUrl(result.token, window.location.origin) });
          } else {
            setMessage(result.message);
          }
        });
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-muted">Your name, as your family knows you</span>
        <input
          type="text"
          value={ownerName}
          onChange={(event) => setOwnerName(event.target.value)}
          placeholder="e.g. Grandma Rose"
          maxLength={MAX_SHARING_NAME_LENGTH}
          required
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">
          Who is it for? <span className="text-sm">(optional, just for your list)</span>
        </span>
        <input
          type="text"
          value={inviteeName}
          onChange={(event) => setInviteeName(event.target.value)}
          placeholder="e.g. Sarah"
          maxLength={MAX_SHARING_NAME_LENGTH}
          className="input"
        />
      </label>
      {message && (
        <p role="alert" className="text-red-800">
          {message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Making the link…" : "Make an invite link"}
        </button>
        <button type="button" className="link" onClick={() => setOpen(false)} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The link in a box, with buttons to copy it or open it in their own mail program. */
export function CopyableLink({ link, ownerName }: { link: string; ownerName: string }) {
  const [copied, setCopied] = useState(false);
  const subject = `${ownerName || "I"} shared a family album with you`;
  const body = `I've started saving the stories behind our family heirlooms on Heirloomy. Open this link to see them (it works once, for ${INVITE_LIFETIME_TEXT}):\n\n${link}`;
  return (
    <div className="flex flex-col gap-2">
      <input
        type="text"
        readOnly
        value={link}
        aria-label="Invite link"
        onFocus={(event) => event.currentTarget.select()}
        className="input font-mono text-sm"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn"
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => setCopied(true));
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <a
          className="btn btn-secondary"
          href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
        >
          Use my own email
        </a>
      </div>
    </div>
  );
}
