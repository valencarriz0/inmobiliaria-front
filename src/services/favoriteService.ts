import { apiRequest, queryString } from "./api.ts";
import { mapPublicPropertySummary } from "../lib/public-property.ts";
import { getAuthToken } from "./authStorage.ts";
import type { PageParams, Pagination } from "../types/pagination.ts";
import type { PublicPropertySummaryDto } from "../types/public-property.ts";

const options = () => ({ token: getAuthToken() });

export const favoriteService = {
  async list(filters: PageParams & { sort?: string } = {}, signal?: AbortSignal) {
    const response = await apiRequest<{ favorites: PublicPropertySummaryDto[]; pagination: Pagination }>(
      `/users/me/favorites${queryString({ ...filters })}`, { ...options(), signal },
    );
    return { ...response, favorites: response.favorites.map(mapPublicPropertySummary) };
  },
  add: (propertyId: string) => apiRequest<void>(`/users/me/favorites/${propertyId}`, { ...options(), method: "PUT" }),
  remove: (propertyId: string) => apiRequest<void>(`/users/me/favorites/${propertyId}`, { ...options(), method: "DELETE" }),
};
