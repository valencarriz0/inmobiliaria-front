import { apiRequest } from "./api.ts";
import { getAuthToken } from "./authStorage.ts";
import type { AdminListedProperty, AdminListedUser, AdminProperty, AdminPropertyDetailResponse, AdminPropertySort, AdminPropertyUpdate, AdminStatistics, AdminStatisticsPeriod, AdminUpdatedProperty, AdminUser, AdminUserDetailResponse, AdminUserFilters, AdminUserHistoryEntry, Pagination, ProfileCorrectionRequest, PropertyHistoryEntry, PublisherRevocationRequest } from "../types/admin.ts";
import type { MessageResponse, PublisherPermissionChangeResponse } from "../types/user.ts";

const options = () => ({ token: getAuthToken() });
function query(values: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
  return params.toString() ? `?${params}` : "";
}

export const adminService = {
  users: (filters: AdminUserFilters = {}, signal?: AbortSignal) => apiRequest<{ users: AdminListedUser[]; pagination: Pagination }>(`/admin/users${query({ ...filters })}`, { ...options(), signal }),
  user: (id: string, signal?: AbortSignal) => apiRequest<AdminUserDetailResponse>(`/admin/users/${id}`, { ...options(), signal }),
  userHistory: (id: string, page: number, signal?: AbortSignal) => apiRequest<{ history: AdminUserHistoryEntry[]; pagination: Pagination }>(`/admin/users/${id}/history${query({ page: String(page) })}`, { ...options(), signal }),
  sendUserPasswordReset: (id: string) => apiRequest<MessageResponse>(`/admin/users/${id}/password-reset`, { ...options(), method: "POST" }),
  requestUserCorrection: (id: string, body: ProfileCorrectionRequest) => apiRequest<MessageResponse>(`/admin/users/${id}/correction-requests`, { ...options(), method: "POST", body }),
  revokeUserPublishing: (id: string, body: PublisherRevocationRequest) => apiRequest<PublisherPermissionChangeResponse>(`/admin/users/${id}/publisher-revocations`, { ...options(), method: "POST", body }),
  disableUser: (id: string) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}/disable`, { ...options(), method: "PATCH" }),
  reactivateUser: (id: string) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}/reactivate`, { ...options(), method: "PATCH" }),
  properties: (filters: { status?: string; q?: string; operationType?: string; propertyType?: string; provinceId?: string; cityId?: string; publisherId?: string; sort?: AdminPropertySort; page?: string; limit?: string } = {}, signal?: AbortSignal) => apiRequest<{ properties: AdminListedProperty[]; pagination: Pagination }>(`/admin/properties${query(filters)}`, { ...options(), signal }),
  property: (id: string, signal?: AbortSignal) => apiRequest<AdminPropertyDetailResponse>(`/admin/properties/${id}`, { ...options(), signal }),
  updateProperty: (id: string, body: AdminPropertyUpdate) => apiRequest<{ property: AdminUpdatedProperty }>(`/admin/properties/${id}`, { ...options(), method: "PATCH", body }),
  propertyHistory: (id: string) => apiRequest<{ history: PropertyHistoryEntry[] }>(`/admin/properties/${id}/history`, options()),
  pauseProperty: (id: string) => apiRequest<{ property: AdminProperty }>(`/admin/properties/${id}/pause`, { ...options(), method: "PATCH" }),
  reactivateProperty: (id: string) => apiRequest<{ property: AdminProperty }>(`/admin/properties/${id}/reactivate`, { ...options(), method: "PATCH" }),
  deleteProperty: (id: string) => apiRequest<{ property: AdminProperty }>(`/admin/properties/${id}`, { ...options(), method: "DELETE" }),
  statistics: (period: AdminStatisticsPeriod, signal?: AbortSignal) => apiRequest<AdminStatistics>(
    `/admin/metrics/statistics${query({ period: String(period) })}`,
    { ...options(), signal },
  ),
};
