import AsyncStorage from "@react-native-async-storage/async-storage";
import { createSupabase } from "@app/shared";
import { AppState } from "react-native";

// Expo inlines EXPO_PUBLIC_* vars at build time, so they must be read with
// these exact static names. Values come from apps/mobile/.env.
export const supabase = createSupabase(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  {
    auth: {
      // Prototype: unencrypted storage. Switch to encrypted storage
      // (expo-secure-store) before launch.
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Only refresh auth tokens while the app is in the foreground.
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
