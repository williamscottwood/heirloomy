import {
  INVITE_LIFETIME_TEXT,
  MAX_SHARING_NAME_LENGTH,
  inviteUrl,
  isInviteExpired,
  memberLabel,
  type AlbumInvite,
  type AlbumMember,
} from "@app/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, TextInput, View } from "react-native";

import { useSession } from "../../ctx";
import {
  cancelAlbumInvite,
  endMembership,
  familyMembers,
  makeInvite,
  openInvites,
  savedOwnerName,
} from "../../lib/entries";
import { EmailInvite } from "../../EmailInvite";
import { AppButton, AppText, COLORS, FONT_SIZE, inputStyle } from "../../ui";

/**
 * Share with family: make invite links (sent with the phone's own Share
 * sheet), see who can view the album and remove them, and cancel invites
 * not used yet. Relatives open the link on the website to accept.
 */
export default function FamilyScreen() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [members, setMembers] = useState<AlbumMember[]>([]);
  const [invites, setInvites] = useState<AlbumInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [inviteeName, setInviteeName] = useState("");
  const [making, setMaking] = useState(false);
  const [made, setMade] = useState<{ id: string; link: string } | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setMessage(null);
    try {
      const [loadedMembers, loadedInvites, name] = await Promise.all([
        familyMembers(userId),
        openInvites(userId),
        savedOwnerName(userId).catch(() => null),
      ]);
      setMembers(loadedMembers);
      setInvites(loadedInvites);
      if (name) setOwnerName((current) => current || name);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't load your family.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function shareLink(link: string, name: string) {
    try {
      await Share.share({
        message: `${name || "I"} shared a family album with you on Heirloomy: the stories behind our family heirlooms. Open this link to see them (it works once, for ${INVITE_LIFETIME_TEXT}):\n\n${link}`,
      });
    } catch {
      setMessage("Couldn't open the Share menu. Try again.");
    }
  }

  async function make() {
    setMaking(true);
    setMessage(null);
    try {
      const invite = await makeInvite({ ownerName, inviteeName: inviteeName.trim() || null });
      const link = inviteUrl(invite.token);
      setMade({ id: invite.id, link });
      void load();
      await shareLink(link, ownerName.trim());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Making the invite failed. Try again.");
    } finally {
      setMaking(false);
    }
  }

  function confirmRemove(member: AlbumMember) {
    Alert.alert(
      `Remove ${memberLabel(member)}?`,
      "They won't see your album any more. You can invite them again later.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            endMembership({ ownerId: member.ownerId, memberId: member.memberId })
              .then(load)
              .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "That didn't work."));
          },
        },
      ],
    );
  }

  function confirmCancel(invite: AlbumInvite) {
    const expired = isInviteExpired(invite);
    Alert.alert(expired ? "Remove this expired invite?" : "Cancel this invite?", expired ? undefined : "The link will stop working.", [
      { text: "Keep it", style: "cancel" },
      {
        text: expired ? "Remove" : "Cancel invite",
        style: "destructive",
        onPress: () => {
          cancelAlbumInvite(invite.id)
            .then(load)
            .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "That didn't work."));
        },
      },
    ]);
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      keyboardShouldPersistTaps="handled"
    >
      <AppText>
        Invite relatives to look at your heirlooms and listen to your stories. They can’t change anything.
        Wishes stay private unless you turn on “Let family see this wish”.
      </AppText>

      {!formOpen ? (
        <AppButton title="Invite someone" onPress={() => setFormOpen(true)} />
      ) : made ? (
        <View style={styles.box}>
          <AppText style={styles.heading}>
            Your invite link is ready
          </AppText>
          <AppText>
            It works once, for {INVITE_LIFETIME_TEXT}. They open it on the website to see your album.
          </AppText>
          <AppButton title="Share the link again" onPress={() => void shareLink(made.link, ownerName.trim())} />
          <EmailInvite inviteId={made.id} />
          <Pressable
            onPress={() => {
              setMade(null);
              setInviteeName("");
            }}
            accessibilityRole="button"
            hitSlop={10}
          >
            <AppText style={styles.link}>Invite someone else</AppText>
          </Pressable>
        </View>
      ) : (
        <View style={styles.box}>
          <AppText muted>Your name, as your family knows you</AppText>
          <TextInput
            style={styles.input}
            value={ownerName}
            onChangeText={setOwnerName}
            placeholder="e.g. Grandma Rose"
            placeholderTextColor={COLORS.muted}
            maxLength={MAX_SHARING_NAME_LENGTH}
            editable={!making}
            accessibilityLabel="Your name, as your family knows you"
          />
          <AppText muted>Who is it for? (optional, just for your list)</AppText>
          <TextInput
            style={styles.input}
            value={inviteeName}
            onChangeText={setInviteeName}
            placeholder="e.g. Sarah"
            placeholderTextColor={COLORS.muted}
            maxLength={MAX_SHARING_NAME_LENGTH}
            editable={!making}
            accessibilityLabel="Who is it for, optional"
          />
          <AppButton
            title={making ? "Making the link…" : "Make and share a link"}
            onPress={() => void make()}
            disabled={making || !ownerName.trim()}
          />
          <Pressable onPress={() => setFormOpen(false)} accessibilityRole="button" hitSlop={10} disabled={making}>
            <AppText style={styles.link}>Cancel</AppText>
          </Pressable>
        </View>
      )}

      {message && <AppText style={styles.error}>{message}</AppText>}

      <AppText style={styles.heading} accessibilityRole="header">
        Who can see your album
      </AppText>
      {members.length === 0 ? (
        <AppText muted>No one yet. Invite someone, and they’ll appear here once they open the link.</AppText>
      ) : (
        members.map((member) => (
          <View key={member.memberId} style={styles.row}>
            <View style={styles.flex}>
              <AppText style={styles.bold}>{memberLabel(member)}</AppText>
              <AppText muted style={styles.small}>
                {member.memberName && member.memberEmail ? `${member.memberEmail} · ` : ""}
                since {new Date(member.createdAt).toLocaleDateString()}
              </AppText>
            </View>
            <Pressable onPress={() => confirmRemove(member)} accessibilityRole="button" hitSlop={10}>
              <AppText style={styles.link}>Remove</AppText>
            </Pressable>
          </View>
        ))
      )}

      {invites.length > 0 && (
        <>
          <AppText style={styles.heading} accessibilityRole="header">
            Invites not used yet
          </AppText>
          {invites.map((invite) => {
            const expired = isInviteExpired(invite);
            return (
              <View key={invite.id} style={styles.row}>
                <View style={styles.flex}>
                  <AppText style={styles.bold}>{invite.inviteeName ?? "Invite link"}</AppText>
                  <AppText muted style={styles.small}>
                    {expired ? "Expired" : `Works until ${new Date(invite.expiresAt).toLocaleDateString()}`}
                  </AppText>
                </View>
                <View style={styles.rowActions}>
                  {!expired && (
                    <Pressable
                      onPress={() => void shareLink(inviteUrl(invite.token), invite.ownerName)}
                      accessibilityRole="button"
                      hitSlop={10}
                    >
                      <AppText style={styles.link}>Share</AppText>
                    </Pressable>
                  )}
                  <Pressable onPress={() => confirmCancel(invite)} accessibilityRole="button" hitSlop={10}>
                    <AppText style={styles.link}>{expired ? "Remove" : "Cancel"}</AppText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 16, paddingBottom: 40 },
  box: { gap: 8, borderLeftWidth: 4, borderLeftColor: COLORS.accent, paddingLeft: 12 },
  heading: { fontSize: FONT_SIZE.title, fontWeight: "700", marginTop: 8 },
  input: { ...inputStyle, paddingVertical: 10 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  error: { color: COLORS.danger },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  rowActions: { flexDirection: "row", gap: 16 },
  flex: { flex: 1 },
  bold: { fontWeight: "700" },
  small: { fontSize: FONT_SIZE.small },
});
