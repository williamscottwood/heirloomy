import { Stack } from "expo-router";

import { FONT_SIZE } from "../../ui";

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerTitleStyle: { fontSize: FONT_SIZE.title } }}>
      <Stack.Screen name="index" options={{ title: "Home" }} />
      <Stack.Screen name="new-entry" options={{ title: "New entry" }} />
      <Stack.Screen name="entry/[id]" options={{ title: "Entry" }} />
    </Stack>
  );
}
