import { getAuthToken } from "./authStorage.ts";
import type { PageParams, Pagination } from "../types/pagination.ts";
import { apiRequest, queryString } from "./api.ts";
import type { SearchAlert, SearchAlertInput } from "../types/search-alert.ts";
const options = () => ({ token: getAuthToken() });
export const searchAlertService = {
  list: (filters: PageParams & { sort?: string } = {}, signal?: AbortSignal) =>
    apiRequest<{ alerts: SearchAlert[]; pagination: Pagination }>(`/users/me/search-alerts${queryString({ ...filters })}`, { ...options(), signal }),
  create: (input: SearchAlertInput) => apiRequest<{ alert: SearchAlert }>("/users/me/search-alerts", { ...options(), method: "POST", body: input }),
  update: (id: string, input: SearchAlertInput) => apiRequest<{ alert: SearchAlert }>(`/users/me/search-alerts/${id}`, { ...options(), method: "PATCH", body: input }),
  activate: (id: string) => apiRequest<{ alert: SearchAlert }>(`/users/me/search-alerts/${id}/activate`, { ...options(), method: "PATCH" }),
  deactivate: (id: string) => apiRequest<{ alert: SearchAlert }>(`/users/me/search-alerts/${id}/deactivate`, { ...options(), method: "PATCH" }),
  remove: (id: string) => apiRequest<void>(`/users/me/search-alerts/${id}`, { ...options(), method: "DELETE" }),
};
