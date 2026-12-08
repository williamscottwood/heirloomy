import { DETAIL_FIELDS, type EntryInfo } from "@app/shared";
import { StyleSheet, View } from "react-native";

import { AppText } from "./ui";

/** The details that are filled in, as a small list; nothing when none are. */
export function EntryDetailsList({ info }: { info: EntryInfo }) {
  const filled = DETAIL_FIELDS.flatMap((field) => {
    const value = info[field.key];
    return value ? [{ ...field, value }] : [];
  });
  if (filled.length === 0) {
    return null;
  }
  return (
    <View style={styles.list}>
      {filled.map((field) => (
        <AppText key={field.key}>
          <AppText muted>{field.short}: </AppText>
          <AppText serif>{field.value}</AppText>
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 2 },
});
