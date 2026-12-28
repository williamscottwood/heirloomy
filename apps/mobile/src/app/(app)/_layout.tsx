import { recordActivity } from "@app/shared";
import { Stack } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { supabase } from "../../lib/supabase";
import { SCREEN_OPTIONS } from "../../ui";

/** Notes once a day that the app was used (the date only), when it opens or comes back to the front. */
function useDailyActivity() {
  const recordedDay = useRef<string | null>(null);
  useEffect(() => {
    const record = async () => {
      const today = new Date().toISOString().slice(0, 10);
      if (recordedDay.current === today) return;
      recordedDay.current = today;
      // If it failed (e.g. offline), try again next time.
      if (!(await recordActivity(supabase, "app"))) recordedDay.current = null;
    };
    void record();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void record();
    });
    return () => subscription.remove();
  }, []);
}

export default function AppLayout() {
  useDailyActivity();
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
      <Stack.Screen name="delete-account" options={{ title: "Delete my account" }} />
      {/* The album screen sets its own title (whose album it is). */}
      <Stack.Screen name="album/[ownerId]" options={{ title: "Family album" }} />
    </Stack>
  );
}
