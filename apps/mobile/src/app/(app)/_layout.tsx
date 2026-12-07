import { Stack } from "expo-router";

import { SCREEN_OPTIONS } from "../../ui";

export default function AppLayout() {
  return (
    <Stack screenOptions={SCREEN_OPTIONS}>
      {/* The home screen adds its own Sign out link (see index.tsx). */}
      <Stack.Screen name="index" options={{ title: "Heirloom Voices" }} />
      <Stack.Screen name="new-entry" options={{ title: "New entry" }} />
      <Stack.Screen name="entry/[id]" options={{ title: "Entry" }} />
    </Stack>
  );
}
