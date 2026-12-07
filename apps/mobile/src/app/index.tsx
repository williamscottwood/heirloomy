import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { supabase } from "../lib/supabase";

type Status = { kind: "checking" } | { kind: "ok" } | { kind: "error"; message: string };

export default function Home() {
  const [status, setStatus] = useState<Status>({ kind: "checking" });

  useEffect(() => {
    // Signed out, RLS returns zero rows without an error, so a clean response
    // proves the URL, publishable key, and table all work.
    supabase
      .from("entries")
      .select("id", { count: "exact", head: true })
      .then(({ error }) => {
        setStatus(error ? { kind: "error", message: error.message } : { kind: "ok" });
      });
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Photo app</Text>
      {status.kind === "checking" && <Text>Checking Supabase connection...</Text>}
      {status.kind === "ok" && <Text>Connected to Supabase</Text>}
      {status.kind === "error" && <Text>Supabase error: {status.message}</Text>}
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
