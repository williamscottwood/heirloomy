import { Stack } from "expo-router";

import { SessionProvider, useSession } from "../ctx";
import { SplashScreenController } from "../splash";
import { SCREEN_OPTIONS } from "../ui";

export default function RootLayout() {
  return (
    <SessionProvider>
      <SplashScreenController />
      <RootNavigator />
    </SessionProvider>
  );
}

// Guards switch screens automatically when the session changes.
// This is UI only; Row Level Security is what actually protects the data.
function RootNavigator() {
  const { session } = useSession();

  return (
    <Stack screenOptions={SCREEN_OPTIONS}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" options={{ title: "Heirloom Voices" }} />
      </Stack.Protected>
    </Stack>
  );
}
