import { useState } from "react";
import { notifyNotificationsUpdated } from "../lib/notification";
import { notificationService } from "../services/notificationService";

export function useMarkConsultationSeen() {
  const [markingIds, setMarkingIds] = useState<ReadonlySet<string>>(new Set());

  async function mark(notificationId: string) {
    if (markingIds.has(notificationId)) return;
    setMarkingIds((ids) => new Set(ids).add(notificationId));
    try {
      await notificationService.read(notificationId);
      notifyNotificationsUpdated();
    } finally {
      setMarkingIds((ids) => {
        const next = new Set(ids);
        next.delete(notificationId);
        return next;
      });
    }
  }

  return { mark, markingIds };
}
