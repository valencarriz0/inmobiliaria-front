import type { AuthUser, PublisherPermissionChangeResponse, PublisherProfile, UpdateProfileInput } from "../types/user.ts";
import { apiRequest } from "./api.ts";
import { getAuthToken } from "./authStorage.ts";

export function updateMe(data: UpdateProfileInput) {
  const body: UpdateProfileInput = {};
  if (data.firstName !== undefined) body.firstName = data.firstName;
  if (data.lastName !== undefined) body.lastName = data.lastName;
  if (data.phone !== undefined) body.phone = data.phone;
  return apiRequest<{ user: AuthUser }>("/users/me", {
    method: "PATCH",
    token: getAuthToken(),
    body,
  });
}

export function getMyPublisherProfile(signal?: AbortSignal) {
  return apiRequest<{ publisherProfile: PublisherProfile }>("/users/me/publisher-profile", { token: getAuthToken(), signal });
}

export function updateMyPublisherProfile(body: Partial<Pick<PublisherProfile, "taxId" | "agencyName">>) {
  return apiRequest<{ publisherProfile: PublisherProfile }>("/users/me/publisher-profile", {
    method: "PATCH", token: getAuthToken(), body,
  });
}

export function resignMyPublishing() {
  return apiRequest<PublisherPermissionChangeResponse>("/users/me/publisher-resignation", { method: "POST", token: getAuthToken() });
}
