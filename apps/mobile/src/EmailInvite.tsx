import { useState } from "react";

import { AddressField, EmailSteps } from "./EmailSteps";
import { albumEmailPreview, emailAlbumInvite } from "./lib/entries";
import { AppButton, AppText } from "./ui";

/** "Email it for me": Heirloomy emails an album invite made here. */
export function EmailInvite({ inviteId }: { inviteId: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (open) {
    return (
      <EmailSteps
        to={email}
        preview={() => albumEmailPreview({ inviteId, email })}
        send={() => emailAlbumInvite({ inviteId, email })}
        onSent={() => {
          setSentTo(email.trim());
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
        note="They will be able to see your whole album."
      >
        <AddressField value={email} onChangeText={setEmail} />
      </EmailSteps>
    );
  }
  return (
    <>
      {!!sentTo && <AppText>Sent to {sentTo}.</AppText>}
      <AppButton title={sentTo ? "Email it again" : "Email it for me"} onPress={() => setOpen(true)} />
    </>
  );
}
