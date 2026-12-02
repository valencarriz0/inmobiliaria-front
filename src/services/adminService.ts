import { apiRequest } from "./api.ts";
import { getAuthToken } from "./authStorage.ts";
import type { AdminProperty, AdminPropertyDetailResponse, AdminPropertySort, AdminPropertyUpdate, AdminStatistics, AdminStatisticsPeriod, AdminUpdatedProperty, AdminUser, AdminUserSort, Pagination, PropertyHistoryEntry } from "../types/admin.ts";

const options = () => ({ token: getAuthToken() });
function query(values: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
  return params.toString() ? `?${params}` : "";
}

export const adminService = {
  users: (filters: { id?: string; q?: string; role?: string; status?: string; sort?: AdminUserSort; page?: string; limit?: string } = {}, signal?: AbortSignal) => apiRequest<{ users: AdminUser[]; pagination: Pagination }>(`/admin/users${query(filters)}`, { ...options(), signal }),
  updateUser: (id: string, body: { firstName?: string; lastName?: string; phone?: string | null }) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}`, { ...options(), method: "PATCH", body }),
  disableUser: (id: string) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}/disable`, { ...options(), method: "PATCH" }),
  reactivateUser: (id: string) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}/reactivate`, { ...options(), method: "PATCH" }),
  properties: (filters: { status?: string; q?: string; operationType?: string; propertyType?: string; provinceId?: string; cityId?: string; publisherId?: string; sort?: AdminPropertySort; page?: string; limit?: string } = {}, signal?: AbortSignal) => apiRequest<{ properties: AdminProperty[]; pagination: Pagination }>(`/admin/properties${query(filters)}`, { ...options(), signal }),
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
