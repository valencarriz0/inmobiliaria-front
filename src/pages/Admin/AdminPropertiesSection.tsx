import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapPin, Pause, Play, Trash2, UserRound } from "lucide-react";
import PublicationCard from "../../components/PublicationCard";
import SearchBarAdmin from "../../components/SearchBarAdmin";
import PaginationControls from "../../components/PaginationControls";
import { PublicationResultsBar } from "../../components/PublicationSearchControls";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import { Button } from "../../components/ui/button";
import { DropdownMenuItem } from "../../components/ui/dropdown-menu";
import { formatPublicLocation } from "../../lib/formatters";
import { PUBLICATIONS_PAGE_SIZE, readAdminPropertySort, readAdminPublicationFilters, readPublicationPage, updatePublicationSearchParams } from "../../lib/publication-search";
import { useLiveSearchText } from "../../hooks/use-live-search-text";
import { usePageRequest } from "../../hooks/use-page-request";
import { adminService } from "../../services/adminService";
import type { AdminListedProperty, AdminPublicationFilters } from "../../types/admin";
import PublicationModerationDialog, { type AdminPublicationAction } from "./PublicationModerationDialog";

const emptyFilters = readAdminPublicationFilters(new URLSearchParams());
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguas"], ["updated", "Última modificación"]] as const;
function publicationLoadError(reason: unknown) {
  return reason instanceof Error ? reason.message : "No se pudieron cargar las publicaciones.";
}

export function AdminPropertiesSection() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readAdminPublicationFilters(searchParams);
  const { q, status, operationType, propertyType, publisherId, cityId, provinceId } = filters;
  const applyText = useCallback((query: string) => {
    setSearchParams((params) => updatePublicationSearchParams(params, { q: query, page: "" }), { replace: true });
  }, [setSearchParams]);
  const searchText = useLiveSearchText(q, applyText);
  const waitingForText = searchText.pending;
  const sort = readAdminPropertySort(searchParams);
  const page = readPublicationPage(searchParams);
  const publicationsState = { publicationsSearch: searchParams.toString() };
  const load = useCallback((signal: AbortSignal) => adminService.properties({
    q: q || undefined, status, operationType: operationType || undefined, propertyType: propertyType || undefined,
    publisherId: publisherId || undefined, cityId: cityId || undefined, provinceId: provinceId || undefined,
    sort, page: String(page), limit: String(PUBLICATIONS_PAGE_SIZE),
  }, signal), [q, status, operationType, propertyType, publisherId, cityId, provinceId, sort, page]);
  const changePage = useCallback((nextPage: number, replace = false) => {
    setSearchParams((params) => updatePublicationSearchParams(params, { page: nextPage === 1 ? "" : String(nextPage) }), { replace });
  }, [setSearchParams]);
  const { data, previousData, loading: fetching, error, refresh: reload } = usePageRequest(load, {
    page, onPageChange: changePage, enabled: !waitingForText, errorMessage: publicationLoadError,
  });
  const [action, setAction] = useState<AdminPublicationAction | null>(null);
  const loading = waitingForText || fetching;
  const properties = (data ?? (loading ? previousData : undefined))?.properties ?? [];
  const pagination = data?.pagination;
  const hasFilters = filters.status !== "all" || Boolean(filters.q || filters.publisherId || filters.operationType || filters.propertyType || filters.cityId || filters.provinceId);
  const total = pagination?.total ?? properties.length;
  const first = (page - 1) * PUBLICATIONS_PAGE_SIZE + 1;
  const last = first + properties.length - 1;
  const resultCount = total > 1 && properties.length > 0
    ? `${first === last ? first : `${first}–${last}`} de ${total} publicaciones`
    : `${total} ${total === 1 ? "publicación" : "publicaciones"}`;

  const search = (next: Omit<AdminPublicationFilters, "q">, clearSort = false) => {
    const params = updatePublicationSearchParams(searchParams, {
      q: clearSort ? "" : searchText.query,
      status: next.status === "all" ? "" : next.status,
      operation: next.operationType,
      type: next.propertyType,
      publisherId: next.publisherId,
      cityId: next.cityId,
      provinceId: next.provinceId,
      page: "",
      sort: clearSort ? "" : searchParams.get("sort") ?? "",
    });
    if (params.toString() !== searchParams.toString()) setSearchParams(params);
  };
  const clear = () => {
    searchText.reset();
    search(emptyFilters, true);
  };

  const selectAction = (property: AdminListedProperty, kind: AdminPublicationAction["kind"]) => {
    setAction({ property, kind });
  };

  return <section className="publisher-listings-panel admin-publications-panel" aria-labelledby="admin-publications-title" aria-busy={loading}>
    <div className="publisher-panel-heading">
      <h2 id="admin-publications-title">Publicaciones</h2>
    </div>
    <SearchBarAdmin text={searchText.text} onTextChange={searchText.setText} filters={filters} onChange={search} onClear={clear} />
    {!error && (!loading || properties.length > 0) && <PublicationResultsBar summary={loading ? "Actualizando publicaciones…" : resultCount} sort={sort} options={sortOptions}
      onSort={(value) => setSearchParams(updatePublicationSearchParams(searchParams, { sort: value === "recent" ? "" : value, page: "" }))} />}

    {error ? <div className="publisher-empty-state publisher-consultation-error" role="alert">
      <span>{error}</span>
      <Button variant="outline" onClick={reload}>Reintentar</Button>
    </div> : loading && properties.length === 0 ? <CardListSkeleton label="Cargando publicaciones..." variant="listings" /> : properties.length === 0 ? (
      <div className="publisher-empty-state"><p>No hay publicaciones que coincidan con la búsqueda.</p>{hasFilters && <Button variant="outline" onClick={clear}>Limpiar filtros</Button>}</div>
    ) : <div className="publisher-listing-list publisher-listing-grid">
      {properties.map((property) => {
        const publisherName = property.publisher?.agencyName?.trim()
          || [property.publisher?.firstName?.trim(), property.publisher?.lastName?.trim()].filter(Boolean).join(" ");
        const location = formatPublicLocation({ city: property.city?.name, province: property.province?.name });
        return <PublicationCard
          key={property.id}
          property={property}
          detailTo={`/admin/properties/${property.id}`}
          detailState={publicationsState}
          activity={property.activity}
          actionsDisabled={loading}
          actions={property.publicationStatus !== "deleted" && <>
            {property.publicationStatus === "active" && <DropdownMenuItem onSelect={() => selectAction(property, "pause")}><Pause aria-hidden="true" /> Pausar</DropdownMenuItem>}
            {property.publicationStatus === "paused" && property.publisherCanPublish && <DropdownMenuItem onSelect={() => selectAction(property, "reactivate")}><Play aria-hidden="true" /> Reactivar</DropdownMenuItem>}
            <DropdownMenuItem variant="destructive" onSelect={() => selectAction(property, "delete")}><Trash2 aria-hidden="true" /> Eliminar</DropdownMenuItem>
          </>}
        >
          <dl className="admin-card-details admin-publication-details">
            <div>
              <dt><UserRound aria-hidden="true" /> Publicador</dt>
              <dd>{publisherName || "No informado"}</dd>
            </div>
            <div>
              <dt><MapPin aria-hidden="true" /> Ubicación</dt>
              <dd>{location || "No informada"}</dd>
            </div>
          </dl>
        </PublicationCard>;
      })}
    </div>}
    {!loading && !error && <PaginationControls page={page} totalPages={pagination?.totalPages ?? 0} onPageChange={changePage} />}
    {action && <PublicationModerationDialog action={action} onClose={() => setAction(null)} onSuccess={reload} />}
  </section>;
}
