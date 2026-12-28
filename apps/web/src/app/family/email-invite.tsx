"use client";

import { useState } from "react";

import { EmailField, EmailSteps } from "../email-steps";

import { emailAlbumInvite } from "./actions";

/** "Email it for me": Heirloomy emails an album invite made here. */
export function EmailInvite({ inviteId }: { inviteId: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (open) {
    return (
      <EmailSteps
        to={email}
        run={(preview) => emailAlbumInvite({ inviteId, email }, preview)}
        onSent={() => {
          setSentTo(email.trim());
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
        note="They will be able to see your whole album."
      >
        <EmailField
          label="Their email address"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="e.g. sarah@example.com"
          maxLength={254}
        />
      </EmailSteps>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        {sentTo ? "Email it again" : "Email it for me"}
      </button>
      {sentTo && (
        <p role="status" className="wrap-anywhere">
          Sent to {sentTo}.
        </p>
      )}
    </div>
  );
}
