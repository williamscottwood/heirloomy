import type { EmailPreview } from "@app/shared";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { AppButton, AppText, COLORS, FONT_SIZE, inputStyle } from "./ui";

/**
 * Sending an invitation in two steps: fill in the fields, then see the exact
 * email before tapping Send. Nothing is sent from the first step.
 */
export function EmailSteps({
  children,
  preview,
  send,
  to,
  note,
  onSent,
  onCancel,
}: {
  /** The fields; kept filled in when going back from the email. */
  children: React.ReactNode;
  preview: () => Promise<EmailPreview>;
  send: () => Promise<void>;
  to: string;
  /** Said above Send, e.g. what the person will be able to see. */
  note: string;
  onSent: () => void;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState<EmailPreview | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(step: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await step();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const problem = !!message && <AppText style={styles.error}>{message}</AppText>;

  if (email) {
    return (
      <View style={styles.box}>
        <AppText style={styles.heading}>Ready to send?</AppText>
        <View style={styles.email}>
          <AppText>To: {to.trim()}</AppText>
          <AppText style={styles.bold}>{email.subject}</AppText>
          <AppText>{email.text}</AppText>
        </View>
        <AppText>{note}</AppText>
        {problem}
        <AppButton
          title={busy ? "Sending…" : "Send"}
          disabled={busy}
          onPress={() =>
            void run(async () => {
              await send();
              onSent();
            })
          }
        />
        <Pressable
          onPress={() => {
            setEmail(null);
            setMessage(null);
          }}
          disabled={busy}
          accessibilityRole="button"
          hitSlop={10}
        >
          <AppText style={styles.link}>Change something</AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      {children}
      {problem}
      <AppButton
        title={busy ? "One moment…" : "See the email"}
        disabled={busy}
        onPress={() => void run(async () => setEmail(await preview()))}
      />
      <Pressable onPress={onCancel} disabled={busy} accessibilityRole="button" hitSlop={10}>
        <AppText style={styles.link}>Cancel</AppText>
      </Pressable>
    </View>
  );
}

/** One labelled text box of the form. */
export function EmailField({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <>
      <AppText muted>{label}</AppText>
      <TextInput style={styles.input} placeholderTextColor={COLORS.muted} accessibilityLabel={label} {...input} />
    </>
  );
}

/** The box for the person's address. */
export function AddressField({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  return (
    <EmailField
      label="Their email address"
      value={value}
      onChangeText={onChangeText}
      placeholder="e.g. sarah@example.com"
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={254}
    />
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, borderLeftWidth: 4, borderLeftColor: COLORS.accent, paddingLeft: 12 },
  heading: { fontSize: FONT_SIZE.title, fontWeight: "700" },
  email: {
    gap: 8,
    padding: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 12,
  },
  bold: { fontWeight: "700" },
  input: { ...inputStyle, paddingVertical: 10 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  error: { color: COLORS.danger },
});
