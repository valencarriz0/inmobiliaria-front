import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Clock3, MessageCircle, UserRoundPlus } from "lucide-react";
import { Link } from "react-router-dom";
import {
  StatisticsBar, StatisticsError, StatisticsHeader, StatisticsMetricCard, StatisticsPanel, StatisticsPanelHeading,
} from "../../components/statistics/StatisticsComponents";
import { Button } from "../../components/ui/button";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";
import { usePageRequest } from "../../hooks/use-page-request";
import PaginationControls from "../../components/PaginationControls";
import SortControl from "../../components/SortControl";
import { compareRateChange, formatMetricRate, type StatisticsPeriod } from "../../lib/statistics";
import { adminService } from "../../services/adminService";
import type { AdminStatistics } from "../../types/admin";
import { AdminPendingRequestsChart } from "./AdminPendingRequestsChart";
import "./AdminStatisticsSection.css";

const number = new Intl.NumberFormat("es-AR");
const citySortOptions = [["name", "Ciudad de A a Z"], ["consulted", "Más con consultas"], ["rate", "Mayor porcentaje"]] as const;
type CitySort = typeof citySortOptions[number][0];

function formatRate(rate: number | null) {
  return rate === null ? "Sin datos" : `${formatMetricRate(rate)}%`;
}

function CityConsultations({ initial, period, sort, onSort }: {
  initial: AdminStatistics;
  period: StatisticsPeriod;
  sort: CitySort;
  onSort: (sort: CitySort) => void;
}) {
  const [page, setPage] = useState(1);
  const [hasChanged, setHasChanged] = useState(false);
  const load = useCallback((signal: AbortSignal) => adminService.cityStatistics(period, { page, sort }, signal), [period, page, sort]);
  const { data, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, enabled: hasChanged, errorMessage: "No se pudieron cargar las estadísticas por ciudad.",
  });
  const result = hasChanged ? data : initial;
  const cities = result?.cities ?? [];

  return <StatisticsPanel className="admin-statistics-cities" aria-labelledby="admin-statistics-cities-title">
    <StatisticsPanelHeading title="Publicaciones con consultas por ciudad" titleId="admin-statistics-cities-title" className="flex flex-wrap items-center justify-between gap-3">
      {initial.pagination.total > 0 && <SortControl label="Ordenar estadísticas por ciudad" value={sort} options={citySortOptions} onChange={(value) => {
        onSort(value);
        setPage(1);
        setHasChanged(true);
      }} />}
    </StatisticsPanelHeading>
    {loading ? <SkeletonStatus label="Cargando estadísticas por ciudad..."><Skeleton className="h-32" /></SkeletonStatus>
      : error ? <StatisticsError message={error} onRetry={refresh} />
      : <div className="admin-statistics-table-scroll">
      <table aria-labelledby="admin-statistics-cities-title">
        <thead><tr>
          <th scope="col">Ciudad</th>
          <th scope="col">Con vistas</th>
          <th scope="col">Con consultas</th>
          <th scope="col">% con consultas</th>
        </tr></thead>
        <tbody>
          {cities.length === 0 && <tr><td colSpan={4} className="admin-statistics-empty">No hubo publicaciones con vistas en este período.</td></tr>}
          {cities.map(({ cityId, label, viewed, consulted, rate }) => <tr key={cityId}>
            <th scope="row">{label}</th>
            <td>{number.format(viewed)}</td>
            <td>{number.format(consulted)}</td>
            <td><div className="admin-statistics-city-rate">
              <strong>{formatRate(rate)}</strong>
              <StatisticsBar value={rate} className="admin-statistics-city-bar" />
            </div></td>
          </tr>)}
        </tbody>
      </table>
    </div>}
    {result && <PaginationControls label="Paginación de estadísticas por ciudad" page={page} totalPages={result.pagination.totalPages} onPageChange={(value) => {
      setPage(value);
      setHasChanged(true);
    }} />}
  </StatisticsPanel>;
}

function StatisticsContent({ statistics }: { statistics: AdminStatistics }) {
  const current = statistics.pendingRequests.at(-1);
  const { publisherActivation, consultations } = statistics;

  return <>
    <div className="statistics-grid">
      <AdminPendingRequestsChart cuts={statistics.pendingRequests} />
      <div className="admin-statistics-indicators">
        <StatisticsMetricCard heading="h2" className="admin-statistics-indicator" icon={Clock3}
          title="Solicitudes demoradas" value={current ? number.format(current.delayed) : "Sin datos"}>
          <p>Más de 48 h sin revisión{current && <> · De {number.format(current.pending)} {current.pending === 1 ? "pendiente hoy" : "pendientes hoy"}</>}</p>
          <Button asChild variant="link" size="sm" className="admin-statistics-request-link">
            <Link to="/admin?tab=applications">Ver solicitudes <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </StatisticsMetricCard>
        <StatisticsMetricCard heading="h2" className="admin-statistics-indicator" icon={UserRoundPlus} title="Altas que publican en 14 días"
          value={formatRate(publisherActivation.rate)} comparison={publisherActivation.rate === null ? undefined : compareRateChange(publisherActivation.change)}>
          <p title="Se mide desde el alta del perfil publicador.">{publisherActivation.evaluated === 0
            ? "Sin altas evaluables en el período."
            : `${number.format(publisherActivation.published)} de ${number.format(publisherActivation.evaluated)} ${publisherActivation.evaluated === 1 ? "alta evaluable" : "altas evaluables"}`}</p>
        </StatisticsMetricCard>
        <StatisticsMetricCard heading="h2" className="admin-statistics-indicator" icon={MessageCircle} title="Publicaciones con consultas"
          value={formatRate(consultations.rate)} comparison={consultations.rate === null ? undefined : compareRateChange(consultations.change)}>
          <p>{consultations.viewed === 0
            ? "Sin publicaciones con vistas en el período."
            : `${number.format(consultations.consulted)} de ${number.format(consultations.viewed)} ${consultations.viewed === 1 ? "publicación con vistas" : "publicaciones con vistas"}`}</p>
        </StatisticsMetricCard>
      </div>
    </div>
  </>;
}

export function AdminStatisticsSection() {
  const [{ period, initialSort }, setCriteria] = useState<{ period: StatisticsPeriod; initialSort: CitySort }>({ period: 30, initialSort: "name" });
  const [citySort, setCitySort] = useState<CitySort>("name");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: AdminStatistics } | { error: string }>();

  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;
    void adminService.statistics(period, signal, initialSort)
      .then((data) => { if (!signal.aborted) setResult({ data }); })
      .catch((reason: unknown) => {
        if (!signal.aborted) setResult({ error: reason instanceof Error ? reason.message : "No se pudieron cargar las estadísticas." });
      });
    return () => request.abort();
  }, [period, initialSort, attempt]);

  return <section className="statistics-dashboard" aria-labelledby="admin-statistics-title">
    <StatisticsHeader title="Estadísticas de administración" titleId="admin-statistics-title" period={period}
      onPeriodChange={(value) => { setResult(undefined); setCriteria({ period: value, initialSort: citySort }); }} />
    {!result ? <SkeletonStatus label="Cargando estadísticas...">
      <div className="statistics-grid">
        <StatisticsPanel as="div" className="space-y-4">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="admin-statistics-chart-skeleton" />
        </StatisticsPanel>
        <div className="admin-statistics-indicators"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
      </div>
      <Skeleton className="admin-statistics-cities h-36" />
    </SkeletonStatus> : "error" in result ? (
      <StatisticsError message={result.error} onRetry={() => { setResult(undefined); setAttempt((previous) => previous + 1); }} />
    ) : <>
      <StatisticsContent statistics={result.data} />
      <CityConsultations key={period} initial={result.data} period={period} sort={citySort} onSort={setCitySort} />
    </>}
  </section>;
}
