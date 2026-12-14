import { OPERATION_TYPES, PROPERTY_TYPES } from "../constants/property.ts";
import type { OperationType } from "../types/property.ts";
import type { AdminPublicationFilters, AdminPropertySort } from "../types/admin.ts";
import { isOptionKey } from "./validation.ts";

export const PUBLICATIONS_PAGE_SIZE = 20;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function updatePublicationSearchParams(current: URLSearchParams, changes: Record<string, string | undefined>) {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params;
}

export function readPublicationPage(params: URLSearchParams) {
  const value = params.get("page") ?? "";
  const page = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(page) && page > 0 && page <= 1_000_000 ? page : 1;
}

export function readPublicationCategory(params: URLSearchParams): OperationType | "" {
  const category = params.get("operation") ?? "";
  return isOptionKey(OPERATION_TYPES, category) ? category : "";
}

export function readAdminPublicationFilters(params: URLSearchParams): AdminPublicationFilters {
  const status = params.get("status");
  const type = params.get("type") ?? "";
  const readId = (key: string) => {
    const id = params.get(key) ?? "";
    return uuid.test(id) ? id : "";
  };
  const cityId = readId("cityId");
  return {
    q: (params.get("q") ?? "").trim().slice(0, 200),
    status: status === "active" || status === "paused" || status === "deleted" ? status : "all",
    operationType: readPublicationCategory(params),
    propertyType: isOptionKey(PROPERTY_TYPES, type) ? type : "",
    publisherId: readId("publisherId"),
    cityId,
    provinceId: cityId ? "" : readId("provinceId"),
  };
}

export function readAdminPropertySort(params: URLSearchParams): AdminPropertySort {
  const sort = params.get("sort");
  return sort === "oldest" || sort === "updated" ? sort : "recent";
}

export function publicationListPath(path: "/admin" | "/dashboard", state: unknown) {
  const search = state && typeof state === "object" && "publicationsSearch" in state ? state.publicationsSearch : undefined;
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  if (path === "/admin") params.set("tab", "publications");
  else params.delete("tab");
  return params.size ? `${path}?${params}` : path;
}
