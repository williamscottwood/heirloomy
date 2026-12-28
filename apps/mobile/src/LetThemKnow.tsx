import {
  MAX_SHARING_NAME_LENGTH,
  describeEntryInvite,
  greetingName,
  isEntryInviteExpired,
  type EntryInvite,
} from "@app/shared";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { AddressField, EmailField, EmailSteps } from "./EmailSteps";
import { emailHeirloom, heirloomEmailPreview, stopSharingHeirloom } from "./lib/entries";
import { AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * Under the owner's wish: email the person it names an invitation to see
 * this one heirloom, then see whether they opened it, or stop sharing.
 */
export function LetThemKnow({
  entryId,
  recipient,
  savedOwnerName,
  invite,
  onChanged,
}: {
  entryId: string;
  /** Who the wish names; null if it names no one who can be invited. */
  recipient: string | null;
  savedOwnerName: string | null;
  invite: EntryInvite | null;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const canSend = recipient !== null && (!invite || isEntryInviteExpired(invite));
  const details = { entryId, email, ownerName, recipientName };

  function start() {
    setRecipientName(greetingName(recipient ?? ""));
    setOwnerName((current) => current || (savedOwnerName ?? ""));
    setMessage(null);
    setOpen(true);
  }

  function confirmStop(current: EntryInvite) {
    Alert.alert(
      `Stop sharing with ${current.recipientName}?`,
      "They won't see this heirloom any more, and the link in the email will stop working.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Stop sharing",
          style: "destructive",
          onPress: () => {
            stopSharingHeirloom(current.id)
              .then(onChanged)
              .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "That didn't work."));
          },
        },
      ],
    );
  }

  if (open && canSend) {
    return (
      <EmailSteps
        to={email}
        preview={() => heirloomEmailPreview(details)}
        send={() => emailHeirloom(details)}
        onSent={() => {
          setOpen(false);
          onChanged();
        }}
        onCancel={() => setOpen(false)}
        note={`${recipientName.trim()} will be able to see this heirloom, hear its recordings and read your wish for it, but nothing else in your album.`}
      >
        <AddressField value={email} onChangeText={setEmail} />
        <EmailField
          label="Their name"
          value={recipientName}
          onChangeText={setRecipientName}
          maxLength={MAX_SHARING_NAME_LENGTH}
        />
        <EmailField
          label="Your name, as they know you"
          value={ownerName}
          onChangeText={setOwnerName}
          placeholder="e.g. Grandma Rose"
          maxLength={MAX_SHARING_NAME_LENGTH}
        />
      </EmailSteps>
    );
  }

  return (
    <View style={styles.group}>
      {invite && (
        <>
          <AppText>{describeEntryInvite(invite)}.</AppText>
          <AppText muted style={styles.small}>
            {invite.email}
          </AppText>
          <Pressable onPress={() => confirmStop(invite)} accessibilityRole="button" hitSlop={10}>
            <AppText style={styles.link}>Stop sharing</AppText>
          </Pressable>
        </>
      )}
      {invite && recipient && recipient !== invite.wishRecipient && !canSend && (
        <AppText muted style={styles.small}>
          Your wish now names someone else, so {invite.recipientName} can’t see it. To let{" "}
          {greetingName(recipient) || "them"} know, stop sharing with {invite.recipientName} first.
        </AppText>
      )}
      {canSend && (
        <Pressable onPress={start} accessibilityRole="button" hitSlop={10}>
          <AppText style={styles.link}>
            {invite ? "Send a new email" : `Let ${greetingName(recipient) || "them"} know by email`}
          </AppText>
        </Pressable>
      )}
      {!!message && <AppText style={styles.error}>{message}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  small: { fontSize: FONT_SIZE.small },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  error: { color: COLORS.danger },
});
