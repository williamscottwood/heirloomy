import { useState } from "react";
import { ActivityIndicator, StyleSheet, TextInput, View } from "react-native";

import { DEV_MENU_TOP_SPACE } from "../devSpacing";
import { supabase } from "../lib/supabase";
import { AppButton, AppText, inputStyle } from "../ui";

// No navigation here: when sign-in succeeds the session changes and the
// guard in _layout.tsx switches to the signed-in screens automatically.
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: "sign-in" | "sign-up") {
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

  const canSubmit = email.trim().length > 0 && password.length > 0 && !busy;

  return (
    <View style={styles.container}>
      <AppText serif muted style={styles.tagline}>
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
    paddingTop: 24 + DEV_MENU_TOP_SPACE,
    gap: 12,
  },
  input: inputStyle,
  tagline: { textAlign: "center", marginBottom: 12 },
});
