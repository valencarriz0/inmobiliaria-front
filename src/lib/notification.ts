import type { AppNotification } from "../services/notificationService";

export function notificationDestination(notification: AppNotification) {
  if (notification.type === "new_consultation") return "/dashboard?tab=consultations";
  if (notification.type === "new_publisher_application") return "/admin?tab=applications";
  if (notification.type === "new_property_match" && notification.propertyId) return `/detail/${notification.propertyId}`;
  if (notification.type === "profile_correction_requested") return "/profile#datos-personales";
  return "/profile";
}

export const NOTIFICATIONS_UPDATED = "inmuconnect:notifications-updated";

export function notifyNotificationsUpdated() {
  window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED));
}
