import { canLetThemKnow, ownerRecordings, type AlbumMember, type EntryInvite } from "@app/shared";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AddMemory } from "../../../../AddMemory";
import { useSession } from "../../../../ctx";
import { EntryDetailsList } from "../../../../EntryDetailsList";
import { FamilyMemories } from "../../../../FamilyMemories";
import { LetThemKnow } from "../../../../LetThemKnow";
import { WishBox } from "../../../../WishBox";
import { ImportanceNumber } from "../../../../ImportanceNumber";
import { familyAlbums, getEntry, heirloomInvite, savedOwnerName, type EntryWithPhoto } from "../../../../lib/entries";
import { PhotoGallery } from "../../../../PhotoGallery";
import { PlayAllButton } from "../../../../PlayAllButton";
import { RecordingsPlayer } from "../../../../RecordingsPlayer";
import { AppButton, AppText, COLORS, FONT_SIZE } from "../../../../ui";

/**
 * One heirloom, read-only: a calm screen to look and listen. Edit (top
 * right) opens the edit screen. Shows only what has been filled in.
 */
export default function EntryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<EntryWithPhoto | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [showRecordings, setShowRecordings] = useState(false);
  const { session } = useSession();
  // Someone else's entry is only readable through a shared family album, or
  // when it was shared on its own with "Let them know": view-only, so no Edit. Unknown until loaded.
  const mine = !entry || entry.user_id === session?.user.id;
  // Bumped to reload after a family memory is added or deleted.
  const [reloads, setReloads] = useState(0);
  const reload = () => setReloads((n) => n + 1);
  // Set when the whole album is shared with this user (they may add
  // memories); carries the name the owner gave them.
  const [membership, setMembership] = useState<AlbumMember | null>(null);
  // For the owner: who this heirloom is shared with by "Let them know".
  const [invite, setInvite] = useState<EntryInvite | null>(null);
  const [ownName, setOwnName] = useState<string | null>(null);
  const ownerId = entry?.user_id;
  const userId = session?.user.id;
  useEffect(() => {
    if (!ownerId || !userId || ownerId === userId) return;
    let cancelled = false;
    familyAlbums(userId)
      .then((albums) => {
        if (!cancelled) setMembership(albums.find((album) => album.ownerId === ownerId) ?? null);
      })
      .catch(() => undefined); // "Add your memory" is left out
    return () => {
      cancelled = true;
    };
  }, [ownerId, userId]);
  useEffect(() => {
    if (!entry || !userId || entry.user_id !== userId) return;
    let cancelled = false;
    Promise.all([heirloomInvite(entry.id).catch(() => null), savedOwnerName(userId).catch(() => null)])
      .then(([loadedInvite, name]) => {
        if (cancelled) return;
        setInvite(loadedInvite);
        setOwnName(name);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [entry, userId]);

  // Reloads whenever the screen comes into view, e.g. back from Edit after
  // saving. This also refreshes the signed URLs, which expire.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getEntry(id)
        .then((loaded) => {
          if (cancelled) return;
          setEntry(loaded);
          setMessage(loaded ? null : "That entry no longer exists.");
        })
        .catch((error: unknown) => {
          if (!cancelled) setMessage(error instanceof Error ? error.message : "Couldn't load the entry.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, [id, reloads]),
  );

  // The owner's own telling; relatives' memories have their own section.
  const ownTakes = entry ? ownerRecordings(entry) : [];
  const count = ownTakes.length;
  const openEdit = () => router.push({ pathname: "/entry/[id]/edit", params: { id } });

  return (
    <>
      {/* Always present (not added after loading): iOS's native header can
          miss a button that appears after the screen first shows. */}
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={openEdit}
              disabled={!entry || !mine}
              accessibilityRole="button"
              accessibilityLabel="Edit this entry"
              accessibilityElementsHidden={!mine}
              hitSlop={12}
            >
              {/* The button stays; only its text goes for family members. */}
              <AppText style={styles.headerLink}>{mine ? "Edit" : ""}</AppText>
            </Pressable>
          ),
        }}
      />
      {loading ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          {entry && (
            <>
              {!!entry.title && (
                <AppText style={styles.title} accessibilityRole="header">
                  {entry.title}
                </AppText>
              )}
              <View>
                {entry.photoUrl ? (
                  <Image source={{ uri: entry.photoUrl }} style={styles.photo} resizeMode="contain" />
                ) : (
                  <AppText muted style={styles.placeholder}>
                    Photo unavailable
                  </AppText>
                )}
                <ImportanceNumber importance={entry.importance} style={styles.numberOnPhoto} />
              </View>

              <PhotoGallery photos={entry.extraPhotos} />

              <View style={styles.descriptionRow}>
                <AppText style={[styles.flex, styles.description]}>
                  {entry.description}
                </AppText>
                <PlayAllButton sources={ownTakes.flatMap((r) => (r.audioUrl ? [r.audioUrl] : []))} />
              </View>

              <EntryDetailsList info={entry} />

              <WishBox wish={entry.wish} ownerView={mine} invite={invite} />
              {mine && (invite || canLetThemKnow(entry.wish)) && (
                <LetThemKnow
                  entryId={entry.id}
                  recipient={canLetThemKnow(entry.wish) ? entry.wish.recipient : null}
                  savedOwnerName={ownName}
                  invite={invite}
                  onChanged={reload}
                />
              )}

              <AppText muted>Added {new Date(entry.created_at).toLocaleDateString()}</AppText>

              {/* The separate players stay tucked away until asked for. */}
              {count > 0 && (
                <Pressable
                  onPress={() => setShowRecordings((value) => !value)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showRecordings }}
                  hitSlop={10}
                >
                  <AppText style={styles.link}>
                    {showRecordings
                      ? count === 1
                        ? "Hide the recording"
                        : "Hide recordings"
                      : count === 1
                        ? "Show the recording"
                        : `Show recordings (${count})`}
                  </AppText>
                </Pressable>
              )}
              {showRecordings && <RecordingsPlayer recordings={ownTakes} />}

              <FamilyMemories entry={entry} userId={userId} onChanged={reload} />
              {/* Only relatives the whole album is shared with can add memories. */}
              {!mine && membership && (
                <AddMemory
                  entryId={entry.id}
                  ownerId={entry.user_id}
                  firstPosition={entry.recordings.reduce((max, r) => Math.max(max, r.position + 1), 0)}
                  defaultSpeaker={membership.memberName}
                  onSaved={reload}
                />
              )}

              {/* Easy to find, as well as the Edit link at the top right. */}
              {mine && <AppButton title="Edit" onPress={openEdit} />}
            </>
          )}
          {message && <AppText>{message}</AppText>}
        </ScrollView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 16 },
  container: { padding: 12, gap: 10 },
  photo: { width: "100%", aspectRatio: 1, backgroundColor: COLORS.photoBackground },
  placeholder: { textAlign: "center", paddingVertical: 40 },
  numberOnPhoto: { position: "absolute", left: 8, top: 8 },
  descriptionRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  description: { fontSize: 22, lineHeight: 32 },
  title: { fontSize: 26, lineHeight: 34, fontWeight: "700" },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  headerLink: { fontSize: FONT_SIZE.body, fontWeight: "700", color: COLORS.accent },
});
