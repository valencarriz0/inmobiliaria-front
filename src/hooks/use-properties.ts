import { useCallback } from "react";
import { getPublicProperties } from "../services/publicPropertyService.ts";
import type { PropertySearchFilters } from "../types/property-search.ts";
import { usePageRequest } from "./use-page-request";

export function useProperties(
  filters: PropertySearchFilters | undefined,
  onPageChange: (page: number, replace?: boolean) => void,
  viewerId?: string,
  sessionLoading = false,
) {
  const { operationType, propertyType, provinceId, cityId, currency, minPrice, maxPrice, sort, page = 1, limit } = filters ?? {};
  const load = useCallback((signal: AbortSignal) => getPublicProperties(
    { operationType, propertyType, provinceId, cityId, currency, minPrice, maxPrice, sort, page, limit },
    signal, Boolean(viewerId),
  ), [operationType, propertyType, provinceId, cityId, currency, minPrice, maxPrice, sort, page, limit, viewerId]);

  return usePageRequest(load, {
    page, onPageChange, enabled: Boolean(filters) && !sessionLoading, errorMessage: "No se pudieron cargar las propiedades.",
  });
}
