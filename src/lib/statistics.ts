export const statisticsPeriods = [7, 30, 90] as const;
export type StatisticsPeriod = (typeof statisticsPeriods)[number];

const decimalFormat = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const numberFormat = new Intl.NumberFormat("es-AR");

export type StatisticsComparison = {
  direction: "up" | "down" | "stable" | "unavailable";
  label: string;
};

export function formatMetricRate(value: number) {
  return decimalFormat.format(value);
}

export function compareCount(current: number, previous: number): StatisticsComparison {
  if (previous === 0) {
    return {
      direction: current > 0 ? "up" : "unavailable",
      label: current > 0
        ? `+${numberFormat.format(current)} respecto al período anterior`
        : "Sin período anterior comparable",
    };
  }

  const exactChange = ((current - previous) / previous) * 100;
  const change = Math.round(exactChange * 10) / 10;
  const direction = current > previous ? "up" : current < previous ? "down" : "stable";
  const magnitude = change === 0 && direction !== "stable" ? "<0,1" : formatMetricRate(Math.abs(change));
  return {
    direction,
    label: `${direction === "up" ? "+" : direction === "down" ? "−" : ""}${direction === "stable" ? "0" : magnitude}% respecto al período anterior`,
  };
}

export function compareRate(current: number, previous: number, hasComparablePeriod: boolean): StatisticsComparison {
  return compareRateChange(hasComparablePeriod ? current - previous : null);
}

export function compareRateChange(difference: number | null): StatisticsComparison {
  if (difference === null) {
    return { direction: "unavailable", label: "Sin período anterior comparable" };
  }

  const change = Math.round(difference * 10) / 10;
  const formatted = formatMetricRate(Math.abs(change));
  return {
    direction: change > 0 ? "up" : change < 0 ? "down" : "stable",
    label: `${change > 0 ? "+" : change < 0 ? "−" : ""}${formatted} p.p. respecto al período anterior`,
  };
}
