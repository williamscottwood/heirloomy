import {
  DETAIL_FIELDS,
  MAX_DETAIL_LENGTH,
  MAX_TITLE_LENGTH,
  TITLE_PLACEHOLDER,
  hasDetails,
  type EntryInfo,
} from "@app/shared";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText, COLORS, SERIF, inputStyle } from "./ui";

type FieldProps = { info: EntryInfo; onChange: (info: EntryInfo) => void; disabled?: boolean };

/** The optional one-line title, shown above the story on New entry and Edit. */
export function TitleField({ info, onChange, disabled }: FieldProps) {
  return (
    <View style={styles.field}>
      <AppText muted>Title (optional)</AppText>
      <TextInput
        style={[styles.input, styles.title]}
        value={info.title ?? ""}
        onChangeText={(title) => onChange({ ...info, title })}
        placeholder={TITLE_PLACEHOLDER}
        placeholderTextColor={COLORS.muted}
        maxLength={MAX_TITLE_LENGTH}
        editable={!disabled}
        returnKeyType="done"
        accessibilityLabel="Title, optional"
      />
    </View>
  );
}

/**
 * "Add details": who it first belonged to, roughly when, where it came from.
 * Tucked away behind a link until asked for; already open when any detail
 * is filled in.
 */
export function DetailsFields({ info, onChange, disabled }: FieldProps) {
  const [open, setOpen] = useState(() => hasDetails(info));

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" hitSlop={10} style={styles.linkButton}>
        <AppText style={styles.link}>+ Add details</AppText>
      </Pressable>
    );
  }

  return (
    <View style={styles.details}>
      {DETAIL_FIELDS.map((field) => (
        <View key={field.key} style={styles.field}>
          <AppText muted>{field.label}</AppText>
          <TextInput
            style={styles.input}
            value={info[field.key] ?? ""}
            onChangeText={(value) => onChange({ ...info, [field.key]: value })}
            placeholder={field.placeholder}
            placeholderTextColor={COLORS.muted}
            maxLength={MAX_DETAIL_LENGTH}
            editable={!disabled}
            returnKeyType="done"
            accessibilityLabel={field.label}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  input: { ...inputStyle, paddingVertical: 10 },
  title: { fontFamily: SERIF },
  details: { gap: 8, borderLeftWidth: 4, borderLeftColor: COLORS.line, paddingLeft: 12 },
  linkButton: { alignSelf: "flex-start" },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
});
