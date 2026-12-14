import { useCallback } from "react";
import { publisherPropertyService, type PublisherListFilters } from "../services/publisherPropertyService.ts";
import { usePageRequest } from "./use-page-request";

export function usePublisherProperties(
  { page = 1, limit, q, status, operationType, sort }: PublisherListFilters,
  onPageChange: (page: number, replace?: boolean) => void,
  enabled: boolean,
) {
  const load = useCallback((signal: AbortSignal) => publisherPropertyService.list(
    { page, limit, q, status, operationType, sort }, signal,
  ), [page, limit, q, status, operationType, sort]);

  return usePageRequest(load, {
    page, onPageChange, enabled, errorMessage: "No se pudieron cargar tus publicaciones.",
  });
}
