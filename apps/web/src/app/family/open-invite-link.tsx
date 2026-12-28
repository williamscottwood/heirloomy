"use client";

import { inviteUrl } from "@app/shared";
import { useState } from "react";

import { CopyableLink } from "./invite-maker";

/** "Show link" on an unused invite, built from this site's own address. */
export function OpenInviteLink({ token, ownerName }: { token: string; ownerName: string }) {
  const [link, setLink] = useState<string | null>(null);
  if (!link) {
    return (
      <button type="button" className="link self-start" onClick={() => setLink(inviteUrl(token, window.location.origin))}>
        Show link
      </button>
    );
  }
  return <CopyableLink link={link} ownerName={ownerName} />;
}
