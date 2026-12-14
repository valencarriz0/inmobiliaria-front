import type { AuthUser } from "../types/user.ts";

export function canShowFavorite(user: AuthUser | null, isOwned = false) {
  return user?.role !== "publisher" || !isOwned;
}

export function canManageFavorites(user: AuthUser | null) {
  return user?.role === "interested" || user?.role === "publisher" || user?.role === "admin";
}
