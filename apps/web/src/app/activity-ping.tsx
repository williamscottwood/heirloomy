"use client";

import { recordActivity } from "@app/shared";
import { useEffect } from "react";

import { createClient } from "@/lib/supabase/client";

/** Notes once a day that this user visited the website (the date only). Shows nothing. */
export function ActivityPing({ userId }: { userId: string }) {
  useEffect(() => {
    const key = "heirloomy-active-day";
    const value = `${userId} ${new Date().toISOString().slice(0, 10)}`;
    try {
      if (localStorage.getItem(key) === value) return;
    } catch {
      return; // Storage is blocked: skip rather than ask on every page.
    }
    void recordActivity(createClient(), "web").then((recorded) => {
      if (recorded) localStorage.setItem(key, value);
    });
  }, [userId]);
  return null;
}
