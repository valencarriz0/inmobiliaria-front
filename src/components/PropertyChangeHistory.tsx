import { FilePlus2, History, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { useCallback, useId, useState } from "react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { formatDate } from "../lib/formatters";
import { publisherPropertyService } from "../services/publisherPropertyService";
import { usePageRequest } from "../hooks/use-page-request";
import { actionLabels, displayHistoryValue, historyChanges } from "../lib/property-history";
import PaginationControls from "./PaginationControls";
import SortControl from "./SortControl";
import { Skeleton, SkeletonStatus } from "./ui/skeleton";
import { propertyModerationReasons } from "../constants/property-moderation";

const fieldLabels: Record<string, string> = { title: "Título", description: "Descripción", operationType: "Categoría", propertyType: "Tipo de inmueble", price: "Precio", currency: "Moneda", cityId: "Localidad", street: "Calle", streetNumber: "Número", totalArea: "Superficie total", rooms: "Ambientes", bedrooms: "Dormitorios", bathrooms: "Baños", age: "Antigüedad", acceptsPets: "Mascotas", garage: "Cocheras", expenses: "Expensas", taxes: "Impuestos", commissions: "Comisiones", publicationStatus: "Estado" };

const collectionLabels: Record<string, string> = { images: "las imágenes", services: "los servicios", amenities: "las comodidades" };
const historyReasonLabels = {
  ...propertyModerationReasons,
  property: "Propiedad",
  publishing_revoked: "Permisos de publicación revocados",
};
const actionIcons = {
  created: FilePlus2,
  updated: Pencil,
  paused: Pause,
  reactivated: Play,
  deleted: Trash2,
};
const pageSize = 5;
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguos"]] as const;
type HistorySort = typeof sortOptions[number][0];

export default function PropertyChangeHistory({
  propertyId, loadHistory = publisherPropertyService.history, version,
}: {
  propertyId: string;
  loadHistory?: typeof publisherPropertyService.history;
  version?: string | number;
}) {
  const titleId = useId();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<HistorySort>("recent");
  const load = useCallback((signal: AbortSignal) =>
    loadHistory(propertyId, { page, limit: pageSize, sort }, signal), [loadHistory, propertyId, page, sort]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: "No se pudo cargar el historial de cambios.", version,
  });
  const history = data?.history ?? [];

  return (
    <Card role="region" aria-labelledby={titleId} className="gap-4 rounded-[var(--tab-card-radius)] border-border bg-background p-4 shadow-[0_3px_14px_rgba(23,23,23,0.04)] sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
            <History className="size-[18px]" aria-hidden="true" />
          </span>
          <h2 id={titleId} className="font-grotesk text-lg leading-tight font-semibold tracking-tight">Historial de cambios</h2>
        </div>
        {Boolean((data ?? previousData)?.pagination.total) && (
          <SortControl label="Ordenar historial de cambios" value={sort} options={sortOptions} onChange={(value) => {
            setSort(value);
            setPage(1);
          }} />
        )}
      </header>
      {loading ? (
        <SkeletonStatus label="Consultando historial..." className="divide-y divide-border border-y border-border">
          {[0, 1, 2].map((item) => <div key={item} className="flex items-center gap-2.5 py-2.5">
            <Skeleton className="size-7 shrink-0 rounded-md" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="ml-auto h-3 w-28" />
          </div>)}
        </SkeletonStatus>
      ) : error ? (
        <div className="space-y-3">
          <p role="alert">{error}</p>
          <Button variant="outline" onClick={refresh}>Reintentar</Button>
        </div>
      ) : history.length === 0 ? (
        <p className="text-sm text-foreground/70">No hay cambios registrados para esta publicación.</p>
      ) : (
        <div>
          <ol className="divide-y divide-border border-y border-border">
            {history.map((entry) => {
              const Icon = actionIcons[entry.action];
              const changes = entry.action === "updated" ? historyChanges(entry) : [];
              const reason = entry.reason && historyReasonLabels[entry.reason];

              return <li key={entry.id} className="py-2.5">
                <article className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
                  <span className="grid size-7 place-items-center rounded-md bg-foreground/5 text-foreground/70" aria-hidden="true">
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <header className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                      <h3 className="font-grotesk text-sm font-semibold">{actionLabels[entry.action]}</h3>
                      <time dateTime={entry.createdAt} className="text-xs text-foreground/70 tabular-nums">
                        {formatDate(entry.createdAt)}
                      </time>
                    </header>
                    {(entry.actor || reason || entry.observations) && <dl className="mt-1.5 grid gap-1.5 text-xs">
                      {entry.actor && <div>
                        <dt className="font-medium">Responsable</dt>
                        <dd className="wrap-anywhere">{entry.actor.firstName} {entry.actor.lastName}</dd>
                      </div>}
                      {reason && <div>
                        <dt className="font-medium">Motivo</dt>
                        <dd>{reason}</dd>
                      </div>}
                      {entry.observations && <div>
                        <dt className="font-medium">Observaciones</dt>
                        <dd className="whitespace-pre-wrap wrap-anywhere">{entry.observations}</dd>
                      </div>}
                    </dl>}
                    {changes.length > 0 && (
                      <ul className="mt-1.5 grid gap-2 text-xs">
                        {changes.map(({ key, before, after }) => (
                          <li key={key}>
                            {collectionLabels[key] ? (
                              <p className="text-foreground/70">Se actualizaron {collectionLabels[key]}.</p>
                            ) : (
                              <div className="grid gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]">
                                <p className="font-medium wrap-anywhere">{fieldLabels[key] ?? key}</p>
                                <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                                  <div className="flex min-w-0 items-baseline gap-1.5">
                                    <dt className="shrink-0 text-foreground/70">Antes</dt>
                                    <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere">{displayHistoryValue(key, before ?? null, entry.previousData ?? {})}</dd>
                                  </div>
                                  <div className="flex min-w-0 items-baseline gap-1.5">
                                    <dt className="shrink-0 text-foreground/70">Después</dt>
                                    <dd className="min-w-0 font-medium whitespace-pre-wrap wrap-anywhere">{displayHistoryValue(key, after ?? null, entry.newData ?? {})}</dd>
                                  </div>
                                </dl>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              </li>;
            })}
          </ol>
          <PaginationControls
            label="Paginación del historial de cambios"
            page={page}
            totalPages={data?.pagination.totalPages ?? 0}
            onPageChange={setPage}
          />
        </div>
      )}
    </Card>
  );
}
