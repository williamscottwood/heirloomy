import { SplashScreen } from "expo-router";

import { useSession } from "./ctx";

// Keep the splash screen up until we know whether the user is signed in,
// so they never see the wrong screen flash first.
void SplashScreen.preventAutoHideAsync();

export function SplashScreenController() {
  const { isLoading } = useSession();
  if (!isLoading) {
    SplashScreen.hide();
  }
  return null;
}
