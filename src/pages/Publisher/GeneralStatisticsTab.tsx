import { useEffect, useState } from "react";
import { Eye, Heart, Info, MessageCircle, Percent } from "lucide-react";
import {
  StatisticsBar, StatisticsError, StatisticsHeader, StatisticsMetricCard, StatisticsPanel, StatisticsPanelHeading, StatisticsTrend,
} from "../../components/statistics/StatisticsComponents";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { consultationRate } from "../../lib/publisher-statistics";
import { compareCount, compareRate, formatMetricRate } from "../../lib/statistics";
import { getPublisherMetrics, type PublisherMetrics, type PublisherMetricsPeriod } from "../../services/publisherMetricsService";
import PublisherActivityChart from "./PublisherActivityChart";
import "./GeneralStatisticsTab.css";

const numberFormat = new Intl.NumberFormat("es-AR");
const dateRangeFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" });
const activityMetrics = [
  { key: "views", title: "Vistas", label: "Vistas totales", icon: Eye },
  { key: "consultations", title: "Consultas", label: "Consultas recibidas", icon: MessageCircle },
] as const;

export default function GeneralStatisticsTab() {
  const [period, setPeriod] = useState<PublisherMetricsPeriod>(30);
  const [data, setData] = useState<PublisherMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [metric, setMetric] = useState<string>("views");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void getPublisherMetrics(period, { includeProperties: false }, signal).then((result) => {
      if (!signal.aborted) setData(result);
    }).catch(() => {
      if (!signal.aborted) setError("No se pudieron cargar las estadísticas.");
    }).finally(() => {
      if (!signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [period, retry]);

  return (
    <section className="statistics-dashboard" aria-labelledby="publisher-general-stats-title">
      <StatisticsHeader title="Estadísticas generales" titleId="publisher-general-stats-title"
        description="Actividad e interés que generan tus publicaciones." period={period}
        onPeriodChange={(value) => {
          setLoading(true);
          setError("");
          setPeriod(value);
        }}
      />

      {loading ? <DashboardSkeleton /> : error ? (
        <StatisticsError message={error} onRetry={() => {
          setLoading(true);
          setError("");
          setRetry((value) => value + 1);
        }} />
      ) : data && (
        <StatisticsDashboard data={data} period={period} metric={metric} onMetricChange={setMetric} />
      )}
    </section>
  );
}

function StatisticsDashboard({ data, period, metric, onMetricChange }: {
  data: PublisherMetrics;
  period: PublisherMetricsPeriod;
  metric: string;
  onMetricChange: (value: string) => void;
}) {
  const { totalViews, totalConsultations, totalFavorites, previousPeriod } = data.summary;
  const counts = { views: totalViews, consultations: totalConsultations };
  const currentRate = totalViews > 0 ? consultationRate(totalConsultations, totalViews) : null;
  const previousRate = previousPeriod.views > 0 ? consultationRate(previousPeriod.consultations, previousPeriod.views) : null;
  const first = data.activity[0];
  const last = data.activity.at(-1);
  const dateRange = first && last
    ? dateRangeFormat.formatRange(new Date(`${first.date}T00:00:00Z`), new Date(`${last.date}T00:00:00Z`))
    : `Últimos ${period} días`;

  return (
    <>
      <div className="statistics-grid">
        <StatisticsPanel aria-labelledby="publisher-activity-title">
          <Tabs value={metric} onValueChange={onMetricChange}>
            <StatisticsPanelHeading title="Actividad de tus publicaciones" titleId="publisher-activity-title"
              className="publisher-stats-activity-heading" description={dateRange}>
              <TabsList className="publisher-stats-switch" aria-label="Métrica de actividad">
                {activityMetrics.map(({ key, title, icon: Icon }) => (
                  <TabsTrigger key={key} value={key}>
                    <Icon aria-hidden="true" /> {title}
                  </TabsTrigger>
                ))}
              </TabsList>
            </StatisticsPanelHeading>
            {activityMetrics.map(({ key, label }) => (
              <TabsContent key={key} value={key}>
                <div className="publisher-stats-total">
                  <strong>{numberFormat.format(counts[key])}</strong>
                  <div>
                    <p>{label}</p>
                    <StatisticsTrend comparison={compareCount(counts[key], previousPeriod[key])} />
                  </div>
                </div>
                <PublisherActivityChart
                  activity={data.activity}
                  metric={key}
                  previousTotal={previousPeriod[key]}
                />
              </TabsContent>
            ))}
          </Tabs>
        </StatisticsPanel>

        <StatisticsPanel aria-labelledby="publisher-interest-title">
          <StatisticsPanelHeading title="Del interés al contacto" titleId="publisher-interest-title"
            description={`Comparación con los ${period} días anteriores.`} />

          <div className="publisher-stats-counts">
            <CountComparison label="Consultas recibidas" icon={MessageCircle} current={totalConsultations} previous={previousPeriod.consultations} />
            <CountComparison label="Favoritos activos" icon={Heart} current={totalFavorites} previous={previousPeriod.favorites} />
          </div>

          <section className="publisher-stats-rate" aria-labelledby="publisher-rate-title">
            <h3 id="publisher-rate-title">Tasa de consulta <Percent size={16} aria-hidden="true" /></h3>
            <div className="publisher-stats-rate-value">
              <strong>{currentRate === null ? "Sin datos" : formatRate(currentRate)}</strong>
              {currentRate !== null && <StatisticsTrend comparison={compareRate(currentRate, previousRate ?? 0, previousRate !== null)} />}
            </div>
            <PeriodComparison current={currentRate} previous={previousRate} format={formatRate} />
            <p className="publisher-stats-rate-base">
              <MessageCircle size={15} aria-hidden="true" />
              <span>
                {formatCount(totalConsultations, "consulta", "consultas")} sobre {formatCount(totalViews, "vista", "vistas")} en este período.
                {previousPeriod.views > 0 && (
                  <> Antes, {formatCount(previousPeriod.consultations, "consulta", "consultas")} sobre {formatCount(previousPeriod.views, "vista", "vistas")}.</>
                )}
              </span>
            </p>
          </section>
        </StatisticsPanel>
      </div>
      <p className="publisher-rate-note"><Info size={14} aria-hidden="true" /> La tasa de consulta se calcula sobre eventos de vista y puede incluir varias vistas de una misma persona.</p>
    </>
  );
}

function formatCount(value: number, singular: string, plural: string) {
  return `${numberFormat.format(value)} ${value === 1 ? singular : plural}`;
}

function formatRate(value: number) {
  return `${formatMetricRate(value)}%`;
}

function CountComparison({ label, icon: Icon, current, previous }: {
  label: string;
  icon: typeof Eye;
  current: number;
  previous: number;
}) {
  return (
    <StatisticsMetricCard title={label} icon={Icon} value={numberFormat.format(current)} comparison={compareCount(current, previous)}>
      <PeriodComparison current={current} previous={previous} format={(value) => numberFormat.format(value)} />
    </StatisticsMetricCard>
  );
}

function PeriodComparison({ current, previous, format }: {
  current: number | null;
  previous: number | null;
  format: (value: number) => string;
}) {
  const scale = Math.max(current ?? 0, previous ?? 0) || 1;
  return (
    <dl className="publisher-stats-comparison">
      {([["Actual", current], ["Anterior", previous]] as const).map(([label, value], index) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value === null ? "Sin vistas" : format(value)}
            <StatisticsBar value={value === null ? null : value / scale * 100}
              previous={index === 1} className="publisher-stats-comparison-track" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function DashboardSkeleton() {
  return (
    <SkeletonStatus label="Cargando estadísticas..." className="statistics-grid">
      <StatisticsPanel as="div" className="space-y-4">
        <Skeleton className="h-6 w-3/5" />
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-12 w-2/5" />
        <Skeleton className="h-60 w-full" />
      </StatisticsPanel>
      <StatisticsPanel as="div" className="space-y-4">
        <Skeleton className="h-6 w-3/5" />
        <div className="publisher-stats-counts">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
        <Skeleton className="h-36 w-full" />
      </StatisticsPanel>
    </SkeletonStatus>
  );
}
