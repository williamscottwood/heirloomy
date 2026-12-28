import { PRIVACY_URL, RESET_SENT_MESSAGE, requestPasswordReset, validateNewPassword } from "@app/shared";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, TextInput, View } from "react-native";

import { supabase } from "../lib/supabase";
import { AppButton, AppText, COLORS, inputStyle } from "../ui";

// No navigation here: when sign-in succeeds the session changes and the
// guard in _layout.tsx switches to the signed-in screens automatically.
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: "sign-in" | "sign-up") {
    const invalid = action === "sign-up" ? validateNewPassword(password) : null;
    if (invalid) {
      setMessage(invalid);
      return;
    }
    setBusy(true);
    setMessage(null);
    const credentials = { email: email.trim(), password };
    const { data, error } =
      action === "sign-in"
        ? await supabase.auth.signInWithPassword(credentials)
        : await supabase.auth.signUp(credentials);
    setBusy(false);

    if (error) {
      setMessage(error.message);
    } else if (action === "sign-up" && !data.session) {
      // Only happens if "Confirm email" is still on in the Supabase dashboard.
      setMessage("Check your email to confirm your account, then sign in.");
    }
  }

  // The emailed link opens the website, where they choose a new password.
  async function forgot() {
    if (!email.trim()) {
      setMessage("Type your email address above, then tap Forgot password? again.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await requestPasswordReset(supabase, email);
      setMessage(`${RESET_SENT_MESSAGE} Then come back here and sign in with it.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Try again in a few minutes.");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = email.trim().length > 0 && password.length > 0 && !busy;

  return (
    <View style={styles.container}>
      <AppText muted style={styles.tagline}>
        The stories behind the things we keep, told in the voices of the people who kept them.
      </AppText>
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
      />
      <AppButton title="Sign in" onPress={() => run("sign-in")} disabled={!canSubmit} />
      <AppButton title="Create account" onPress={() => run("sign-up")} disabled={!canSubmit} />
      <Pressable onPress={() => void forgot()} disabled={busy} accessibilityRole="button" hitSlop={10}>
        <AppText style={styles.link}>Forgot password?</AppText>
      </Pressable>
      <Pressable onPress={() => void Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={10}>
        <AppText style={styles.link}>Privacy policy</AppText>
      </Pressable>
      {busy && <ActivityIndicator />}
      {message && <AppText>{message}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    paddingTop: 24,
    gap: 12,
  },
  input: inputStyle,
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4, textAlign: "center" },
  tagline: { textAlign: "center", marginBottom: 12 },
});
