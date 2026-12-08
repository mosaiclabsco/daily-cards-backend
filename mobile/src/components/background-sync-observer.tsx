import { useEffect } from "react";
import { useLive } from "@/lib/live";
import { configureBackgroundSync } from "@/lib/background-sync";
export function BackgroundSyncObserver() {
  const live = useLive();
  const enabled = !!live?.data?.profile && !!live.data.follows.length;
  useEffect(() => {
    void configureBackgroundSync(enabled).catch(() => {});
  }, [enabled]);
  return null;
}
