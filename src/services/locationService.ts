import { getAuthToken } from "./authStorage.ts";
import { apiRequest, queryString } from "./api.ts";
import type { PageParams, Pagination } from "../types/pagination.ts";
import type { City, GeocodeAddressInput, GeocodingMatch, LocationSearchResult, Province } from "../types/location.ts";

export function getProvinces(signal?: AbortSignal) {
  return apiRequest<{ provinces: Province[] }>("/locations/provinces", { signal });
}

export function getCities(provinceId?: string, signal?: AbortSignal, filters: PageParams & { q?: string } = {}) {
  return apiRequest<{ cities: City[]; pagination: Pagination }>(`/locations/cities${queryString({ provinceId, ...filters })}`, { signal });
}

export function getCity(id: string, signal?: AbortSignal) {
  return apiRequest<{ city: City }>(`/locations/cities/${encodeURIComponent(id)}`, { signal });
}

export function searchLocations(query: string, signal?: AbortSignal) {
  const normalizedQuery = query.trim();
  if (normalizedQuery.length < 2) return Promise.resolve({ locations: [] as LocationSearchResult[] });
  return apiRequest<{ locations: LocationSearchResult[] }>(`/locations/search?q=${encodeURIComponent(normalizedQuery)}`, { signal });
}

export function geocodeAddress(input: GeocodeAddressInput) {
  return apiRequest<{ matches: GeocodingMatch[] }>("/locations/geocode", {
    method: "POST",
    token: getAuthToken(),
    body: {
      cityId: input.cityId,
      street: input.street.trim(),
      streetNumber: input.streetNumber?.trim() || null,
    },
  });
}
