import { useEffect } from "react";
import { NOTIFICATIONS_UPDATED } from "../lib/notification";

export function useNotificationRefresh(refresh: () => void, { enabled = true, poll = false, onFocus = false } = {}) {
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener(NOTIFICATIONS_UPDATED, refresh);
    if (onFocus) window.addEventListener("focus", refresh);
    const timer = poll ? window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30_000) : undefined;
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED, refresh);
      if (onFocus) window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [enabled, onFocus, poll, refresh]);
}
