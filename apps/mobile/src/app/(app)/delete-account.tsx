import {
  PRIVACY_URL,
  deleteAccount,
  describeDeletion,
  getAccountSummary,
  type AccountSummary,
} from "@app/shared";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, TextInput } from "react-native";

import { useSession } from "../../ctx";
import { supabase } from "../../lib/supabase";
import { AppButton, AppText, COLORS, inputStyle } from "../../ui";

/** Delete my account: lists what goes, asks for the password, then deletes it all. */
export default function DeleteAccountScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    getAccountSummary(supabase).then(
      (loaded) => {
        if (current) setSummary(loaded);
      },
      (error: unknown) => {
        if (current) setMessage(error instanceof Error ? error.message : "Couldn't load what's in your account.");
      },
    );
    return () => {
      current = false;
    };
  }, []);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      await deleteAccount(supabase, password);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That didn't work. Try again in a few minutes.");
      setBusy(false);
      return;
    }
    Alert.alert("Your account is deleted", "Thank you for keeping your family's stories with us.");
    // Forgets the session on this phone; the guard in _layout.tsx then shows Sign in.
    await supabase.auth.signOut({ scope: "local" });
  }

  function confirm() {
    Alert.alert("Delete everything?", "This can't be undone, by you or by us.", [
      { text: "Keep my account", style: "cancel" },
      { text: "Delete everything", style: "destructive", onPress: () => void run() },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {summary && (
        <>
          <AppText style={styles.bold}>This will be deleted from {session?.user.email}:</AppText>
          {describeDeletion(summary).map((line) => (
            <AppText key={line}>{`•  ${line}`}</AppText>
          ))}
          <AppText>
            <AppText style={styles.bold}>It can&apos;t be undone, by you or by us.</AppText> If there are photos or
            voices you want to keep, save them somewhere else first.
          </AppText>
          <TextInput
            style={inputStyle}
            placeholder="Your password"
            accessibilityLabel="Type your password to confirm"
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
          />
        </>
      )}
      {!summary && !message && <ActivityIndicator />}
      {message && <AppText accessibilityRole="alert">{message}</AppText>}
      {summary && (
        <AppButton
          title={busy ? "Deleting… keep the app open" : "Delete everything"}
          color={COLORS.danger}
          onPress={confirm}
          disabled={busy || !password}
        />
      )}
      <AppButton title="Keep my account" color={COLORS.secondary} onPress={() => router.back()} disabled={busy} />
      <Pressable onPress={() => void Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
        <AppText style={styles.link}>Privacy policy</AppText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  bold: { fontWeight: "700" },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
});
