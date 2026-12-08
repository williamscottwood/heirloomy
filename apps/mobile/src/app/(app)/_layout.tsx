import { Stack } from "expo-router";

import { SCREEN_OPTIONS } from "../../ui";

export default function AppLayout() {
  return (
    <Stack screenOptions={SCREEN_OPTIONS}>
      {/* The home screen adds its own Sign out link (see index.tsx). */}
      <Stack.Screen name="index" options={{ title: "Heirloomy" }} />
      <Stack.Screen name="new-entry" options={{ title: "New entry" }} />
      <Stack.Screen name="entry/[id]/index" options={{ title: "Heirloom" }} />
      <Stack.Screen name="entry/[id]/edit" options={{ title: "Edit entry" }} />
      <Stack.Screen name="three-for-free/index" options={{ title: "Three for Free" }} />
      <Stack.Screen name="three-for-free/choose" options={{ title: "Choose a treasure" }} />
      <Stack.Screen name="family" options={{ title: "Share with family" }} />
      {/* The album screen sets its own title (whose album it is). */}
      <Stack.Screen name="album/[ownerId]" options={{ title: "Family album" }} />
    </Stack>
  );
}
