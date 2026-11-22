import { StatisticsPanel, StatisticsPanelHeading } from "../../components/statistics/StatisticsComponents";
import type { AdminPendingRequestsCut } from "../../types/admin";

const series = [
  { key: "pending", label: "Todas las pendientes" },
  { key: "delayed", label: "Con más de 48 h" },
] as const;
const number = new Intl.NumberFormat("es-AR");
const compactNumber = new Intl.NumberFormat("es-AR", { notation: "compact" });

function cutLabel(daysAgo: number) {
  return daysAgo === 0 ? "Hoy" : `Hace ${daysAgo} d`;
}

export function AdminPendingRequestsChart({ cuts }: { cuts: AdminPendingRequestsCut[] }) {
  const latest = cuts.at(-1);
  const maximum = Math.max(0, ...cuts.map(({ pending }) => pending));
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, maximum / 4)));
  const step = ([1, 2, 5, 10].find((factor) => 4 * factor * magnitude >= maximum) ?? 10) * magnitude;
  const scale = step * 4;
  const ticks = [scale, 3 * step, 2 * step, step, 0];
  const labelCount = Math.min(5, cuts.length);
  const labelIndices = new Set(Array.from({ length: labelCount }, (_, index) =>
    Math.round(index * (cuts.length - 1) / Math.max(1, labelCount - 1))
  ));
  const x = (daysAgo: number) => 100 * (1 - daysAgo / Math.max(1, cuts[0]?.daysAgo ?? 0));
  const y = (value: number) => 100 * (1 - value / scale);

  return <StatisticsPanel as="figure" className="admin-pending-chart" aria-labelledby="admin-pending-chart-title">
    <StatisticsPanelHeading as="figcaption" title="Evolución de solicitudes pendientes" titleId="admin-pending-chart-title"
      description="Cortes semanales y situación actual" />
    <div className="statistics-chart-labels admin-pending-chart-axes" aria-hidden="true">
      <div className="admin-pending-chart-counts">
        {ticks.map((tick) => <span key={tick} style={{ top: `${y(tick)}%` }}>{compactNumber.format(tick)}</span>)}
      </div>
      <div className="admin-pending-chart-plot">
        {cuts.map((cut, index) => labelIndices.has(index) &&
          <span className="admin-pending-chart-date" key={cut.daysAgo} data-last={cut.daysAgo === 0 || undefined}
            style={{ left: `${x(cut.daysAgo)}%` }}>
            {cutLabel(cut.daysAgo)}
          </span>
        )}
        <svg className="admin-pending-chart-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[0, 25, 50, 75, 100].map((position) => <line key={position} x1="0" x2="100" y1={position} y2={position} />)}
          {cuts.map((cut) => <line key={cut.daysAgo} x1={x(cut.daysAgo)} x2={x(cut.daysAgo)} y1="0" y2="100" />)}
          {series.map(({ key }) => <polyline key={key} className={`is-${key}`} points={cuts.map((cut) =>
            `${x(cut.daysAgo)},${y(cut[key])}`
          ).join(" ")} />)}
        </svg>
        {series.map(({ key, label }) => cuts.map((cut) => (
          <span className={`admin-pending-chart-dot is-${key}`} key={`${key}-${cut.daysAgo}`}
            title={`${cutLabel(cut.daysAgo)} · ${label} (${number.format(cut[key])})`}
            style={{ left: `${x(cut.daysAgo)}%`, top: `${y(cut[key])}%` }} />
        )))}
        {latest && series.map(({ key }) => (
          <strong className={`admin-pending-chart-latest is-${key}`} key={key}
            data-close={Math.abs(y(latest.pending) - y(latest.delayed)) < 9 || undefined}
            style={{ top: `${y(latest[key])}%` }}>{compactNumber.format(latest[key])}</strong>
        ))}
      </div>
    </div>
    <ul className="statistics-chart-caption admin-pending-chart-legend" aria-hidden="true">
      {series.map(({ key, label }) => <li key={key}><span className={`is-${key}`} />{label}</li>)}
    </ul>
    <div className="sr-only">
      <table>
        <caption>Solicitudes pendientes por corte</caption>
        <thead><tr><th scope="col">Corte</th>{series.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}</tr></thead>
        <tbody>{cuts.map((cut) => <tr key={cut.daysAgo}>
          <th scope="row">{cutLabel(cut.daysAgo)}</th>
          {series.map(({ key }) => <td key={key}>{number.format(cut[key])}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </StatisticsPanel>;
}
