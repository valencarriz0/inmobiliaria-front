import { apiRequest, queryString } from "./api.ts";
import { getAuthToken } from "./authStorage.ts";
import type { AdminListedProperty, AdminListedUser, AdminPropertyDetailResponse, AdminPropertyModeration, AdminPropertySort, AdminPropertyState, AdminStatistics, AdminStatisticsPeriod, AdminUser, AdminUserDetailResponse, AdminUserFilters, AdminUserHistoryEntry, Pagination, ProfileCorrectionRequest, PropertyHistoryEntry, PublisherRevocationRequest } from "../types/admin.ts";
import type { PageParams } from "../types/pagination.ts";
import type { AdminCityConsultations } from "../types/admin.ts";
import type { MessageResponse, PublisherPermissionChangeResponse } from "../types/user.ts";

const options = () => ({ token: getAuthToken() });
export const adminService = {
  users: (filters: AdminUserFilters = {}, signal?: AbortSignal) => apiRequest<{ users: AdminListedUser[]; pagination: Pagination }>(`/admin/users${queryString({ ...filters })}`, { ...options(), signal }),
  user: (id: string, signal?: AbortSignal, page?: number) => apiRequest<AdminUserDetailResponse>(`/admin/users/${id}${queryString({ page })}`, { ...options(), signal }),
  userHistory: (id: string, page: number, signal?: AbortSignal) => apiRequest<{ history: AdminUserHistoryEntry[]; pagination: Pagination }>(`/admin/users/${id}/history${queryString({ page: String(page) })}`, { ...options(), signal }),
  sendUserPasswordReset: (id: string) => apiRequest<MessageResponse>(`/admin/users/${id}/password-reset`, { ...options(), method: "POST" }),
  requestUserCorrection: (id: string, body: ProfileCorrectionRequest) => apiRequest<MessageResponse>(`/admin/users/${id}/correction-requests`, { ...options(), method: "POST", body }),
  revokeUserPublishing: (id: string, body: PublisherRevocationRequest) => apiRequest<PublisherPermissionChangeResponse>(`/admin/users/${id}/publisher-revocations`, { ...options(), method: "POST", body }),
  disableUser: (id: string) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}/disable`, { ...options(), method: "PATCH" }),
  reactivateUser: (id: string) => apiRequest<{ user: AdminUser }>(`/admin/users/${id}/reactivate`, { ...options(), method: "PATCH" }),
  properties: (filters: { status?: string; q?: string; operationType?: string; propertyType?: string; provinceId?: string; cityId?: string; publisherId?: string; sort?: AdminPropertySort; page?: string; limit?: string } = {}, signal?: AbortSignal) => apiRequest<{ properties: AdminListedProperty[]; pagination: Pagination }>(`/admin/properties${queryString({ ...filters })}`, { ...options(), signal }),
  property: (id: string, signal?: AbortSignal) => apiRequest<AdminPropertyDetailResponse>(`/admin/properties/${id}`, { ...options(), signal }),
  propertyHistory: (id: string, filters: PageParams & { sort?: string } = {}, signal?: AbortSignal) =>
    apiRequest<{ history: PropertyHistoryEntry[]; pagination: Pagination }>(`/admin/properties/${id}/history${queryString({ ...filters })}`, { ...options(), signal }),
  pauseProperty: (id: string, body: AdminPropertyModeration) => apiRequest<{ property: AdminPropertyState }>(`/admin/properties/${id}/pause`, { ...options(), method: "PATCH", body }),
  reactivateProperty: (id: string) => apiRequest<{ property: AdminPropertyState }>(`/admin/properties/${id}/reactivate`, { ...options(), method: "PATCH" }),
  deleteProperty: (id: string, body: AdminPropertyModeration) => apiRequest<{ property: AdminPropertyState }>(`/admin/properties/${id}`, { ...options(), method: "DELETE", body }),
  statistics: (period: AdminStatisticsPeriod, signal?: AbortSignal, sort?: string) => apiRequest<AdminStatistics>(
    `/admin/metrics/statistics${queryString({ period, sort })}`,
    { ...options(), signal },
  ),
  cityStatistics: (period: AdminStatisticsPeriod, filters: PageParams & { sort: string }, signal?: AbortSignal) =>
    apiRequest<{ cities: AdminCityConsultations[]; pagination: Pagination }>(
      `/admin/metrics/statistics/cities${queryString({ period, ...filters })}`, { ...options(), signal },
    ),
};
