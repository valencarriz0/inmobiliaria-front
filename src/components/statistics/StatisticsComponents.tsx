import { useId, type HTMLAttributes, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, Minus, type LucideIcon } from "lucide-react";
import { statisticsPeriods, type StatisticsComparison, type StatisticsPeriod } from "../../lib/statistics";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import "./StatisticsComponents.css";

export function StatisticsHeader({ title, titleId, description, period, onPeriodChange }: {
  title: string;
  titleId: string;
  description?: string;
  period: StatisticsPeriod;
  onPeriodChange: (period: StatisticsPeriod) => void;
}) {
  const selectId = useId();

  return <header className="publisher-panel-heading statistics-heading">
    <div>
      <h1 id={titleId}>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    <div className="statistics-period-control">
      <label htmlFor={selectId}>Período</label>
      <Select value={String(period)} onValueChange={(value) => onPeriodChange(Number(value) as StatisticsPeriod)}>
        <SelectTrigger id={selectId} aria-label="Seleccionar período">
          <CalendarDays aria-hidden="true" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {statisticsPeriods.map((days) => <SelectItem key={days} value={String(days)}>Últimos {days} días</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  </header>;
}

export function StatisticsPanel({ as: Element = "section", className, ...props }: HTMLAttributes<HTMLElement> & {
  as?: "section" | "figure" | "div";
}) {
  return <Element className={cn("publisher-panel statistics-panel", className)} {...props} />;
}

export function StatisticsPanelHeading({ as: Element = "header", title, titleId, description, className, children }: {
  as?: "header" | "figcaption";
  title: string;
  titleId: string;
  description?: string;
  className?: string;
  children?: ReactNode;
}) {
  return <Element className={cn("statistics-panel-heading", className)}>
    <div>
      <h2 id={titleId}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
    {children}
  </Element>;
}

export function StatisticsTrend({ comparison }: { comparison: StatisticsComparison }) {
  const Icon = comparison.direction === "up" ? ArrowUpRight : comparison.direction === "down" ? ArrowDownRight : Minus;
  const previousPeriod = " respecto al período anterior";
  const hasPreviousPeriod = comparison.label.endsWith(previousPeriod);
  const value = hasPreviousPeriod ? comparison.label.slice(0, -previousPeriod.length) : comparison.label;

  return <span className={`statistics-trend is-${comparison.direction}`} title={comparison.label}>
    <Icon size={13} aria-hidden="true" /> {value}
    {hasPreviousPeriod && <span className="sr-only">{previousPeriod}</span>}
  </span>;
}

export function StatisticsMetricCard({ title, icon: Icon, value, comparison, heading: Heading = "h3", className, children }: {
  title: string;
  icon: LucideIcon;
  value: string;
  comparison?: StatisticsComparison;
  heading?: "h2" | "h3";
  className?: string;
  children?: ReactNode;
}) {
  return <section className={cn("statistics-metric-card", className)}>
    <Heading className="statistics-metric-title">{title} <Icon size={16} aria-hidden="true" /></Heading>
    <strong className="statistics-metric-value">{value}</strong>
    {comparison && <StatisticsTrend comparison={comparison} />}
    {children}
  </section>;
}

export function StatisticsBar({ value, previous, className }: {
  value: number | null;
  previous?: boolean;
  className?: string;
}) {
  return <span className={cn("statistics-bar", className)} aria-hidden="true">
    {value !== null && (
      <span data-previous={previous || undefined} data-zero={value === 0 || undefined}
        style={value > 0 ? { width: `${value}%` } : undefined} />
    )}
  </span>;
}

export function StatisticsError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="statistics-error" role="alert">
    <p>{message}</p>
    <Button variant="outline" onClick={onRetry}>Reintentar</Button>
  </div>;
}
