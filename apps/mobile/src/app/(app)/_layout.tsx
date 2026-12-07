import { Stack } from "expo-router";

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: "Home" }} />
      <Stack.Screen name="new-entry" options={{ title: "New entry" }} />
      <Stack.Screen name="entry/[id]" options={{ title: "Entry" }} />
    </Stack>
  );
}
