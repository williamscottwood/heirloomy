import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, StyleSheet, Text, View } from "react-native";

import { useSession } from "../../ctx";
import { supabase } from "../../lib/supabase";

export default function Home() {
  const router = useRouter();
  const { session } = useSession();
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
    // "local" signs out this device only; the default ("global") would sign
    // the user out everywhere, including the website.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      setError(error.message);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Photo app</Text>
      <Text>Signed in as {session?.user.email}</Text>
      <Button title="+ New entry" onPress={() => router.push("/new-entry")} />
      <Button title="Sign out" onPress={signOut} />
      {error && <Text>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
  },
});
