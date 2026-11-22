import type { PublisherPropertyMetric } from "../services/publisherMetricsService";

export type PropertyMetricSort = "views" | "consultations" | "favorites" | "rate";

export function consultationRate(consultations: number, views: number) {
  return views > 0 ? (consultations / views) * 100 : 0;
}

export function sortPropertyMetrics(properties: PublisherPropertyMetric[], sort: PropertyMetricSort) {
  return [...properties].sort((first, second) => {
    const firstValue = sort === "rate"
      ? consultationRate(first.consultations, first.views)
      : first[sort];
    const secondValue = sort === "rate"
      ? consultationRate(second.consultations, second.views)
      : second[sort];
    return secondValue - firstValue || first.title.localeCompare(second.title, "es");
  });
}
