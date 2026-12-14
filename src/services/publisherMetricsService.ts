import type { PageParams, Pagination } from "../types/pagination.ts";
import { apiRequest, queryString } from "./api.ts";
import { getAuthToken } from "./authStorage.ts";
import type { StatisticsPeriod } from "../lib/statistics.ts";
import type { PublicationActivity } from "../types/publisher-property.ts";

export interface PublisherMetricsSummary {
  activeProperties: number;
  pausedProperties: number;
  totalViews: number;
  totalConsultations: number;
  totalFavorites: number;
  previousPeriod: {
    views: number;
    consultations: number;
    favorites: number;
  };
}

export interface PublisherPropertyMetric extends PublicationActivity {
  propertyId: string;
  title: string;
  publicationStatus: "active" | "paused";
  city: string | null;
  province: string | null;
  image: string | null;
  previousViews: number;
  previousConsultations: number;
  favorites: number;
  previousFavorites: number;
}

export interface PublisherActivityDay {
  date: string;
  views: number;
  consultations: number;
}

export interface PublisherMetrics {
  pagination?: Pagination;
  period: PublisherMetricsPeriod | null;
  summary: PublisherMetricsSummary;
  mostViewed: { propertyId: string; title: string; views: number } | null;
  properties: PublisherPropertyMetric[];
  activity: PublisherActivityDay[];
}

export type PublisherMetricsPeriod = StatisticsPeriod;

export function getPublisherMetrics(
  period?: PublisherMetricsPeriod,
  filters: PageParams & { includeProperties?: boolean } = {},
  signal?: AbortSignal,
) {
  return apiRequest<PublisherMetrics>(`/publisher/metrics${queryString({ period, ...filters })}`, { token: getAuthToken(), signal });
}
