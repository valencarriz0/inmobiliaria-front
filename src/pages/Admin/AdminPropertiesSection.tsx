import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ExternalLink, Eye, ImageIcon, MapPin, MoreVertical, Pause, Play, Trash2, UserRound } from "lucide-react";
import ActivityCard from "../../components/ActivityCard";
import SearchBarAdmin from "../../components/SearchBarAdmin";
import { PublicationPagination, PublicationResultsBar } from "../../components/PublicationSearchControls";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import { Button } from "../../components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { FieldError } from "../../components/ui/field-error";
import { OPERATION_TYPES, PUBLICATION_STATUSES } from "../../constants/property";
import { formatPrice } from "../../lib/formatters";
import { PUBLICATIONS_PAGE_SIZE, readAdminPropertySort, readAdminPublicationFilters, readPublicationPage, updatePublicationSearchParams } from "../../lib/publication-search";
import { useLiveSearchText } from "../../hooks/use-live-search-text";
import { adminService } from "../../services/adminService";
import type { AdminProperty, AdminPublicationFilters, Pagination } from "../../types/admin";

const emptyFilters = readAdminPublicationFilters(new URLSearchParams());
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguas"], ["updated", "Última modificación"]] as const;
type PropertiesRequest = Parameters<typeof adminService.properties>[0];
type PropertiesResult = {
  request: PropertiesRequest;
  reloadKey: number;
  properties: AdminProperty[];
  pagination?: Pagination;
  error?: string;
};
type AdminPublicationAction = { property: AdminProperty; kind: "pause" | "reactivate" | "delete" };

function publicationLocation(property: AdminProperty) {
  return [property.city?.name, property.province?.name].filter(Boolean).join(", ") || "Ubicación no informada";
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
  const request = useMemo(() => ({
    q: q || undefined, status, operationType: operationType || undefined, propertyType: propertyType || undefined,
    publisherId: publisherId || undefined, cityId: cityId || undefined, provinceId: provinceId || undefined,
    sort, page: String(page), limit: String(PUBLICATIONS_PAGE_SIZE),
  }), [q, status, operationType, propertyType, publisherId, cityId, provinceId, sort, page]);
  const [result, setResult] = useState<PropertiesResult>();
  const [reloadKey, setReloadKey] = useState(0);
  const [action, setAction] = useState<AdminPublicationAction | null>(null);
  const [actionError, setActionError] = useState("");
  const [savingAction, setSavingAction] = useState(false);
  const current = !waitingForText && result?.request === request && result.reloadKey === reloadKey ? result : undefined;
  const error = current?.error;
  const lastPage = Math.max(1, current?.pagination?.totalPages ?? page);
  const loading = !current || page > lastPage;
  const properties = result?.properties ?? [];
  const pagination = result?.pagination;
  const hasFilters = filters.status !== "all" || Boolean(filters.q || filters.publisherId || filters.operationType || filters.propertyType || filters.cityId || filters.provinceId);
  const total = pagination?.total ?? properties.length;
  const first = (page - 1) * PUBLICATIONS_PAGE_SIZE + 1;
  const last = first + properties.length - 1;
  const resultCount = total > 1 && properties.length > 0
    ? `${first === last ? first : `${first}–${last}`} de ${total} publicaciones`
    : `${total} ${total === 1 ? "publicación" : "publicaciones"}`;

  useEffect(() => {
    if (waitingForText) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await adminService.properties(request, controller.signal);
        if (!controller.signal.aborted) setResult({ ...response, request, reloadKey });
      } catch (reason) {
        if (!controller.signal.aborted) setResult({
          request, reloadKey, properties: [],
          error: reason instanceof Error ? reason.message : "No se pudieron cargar las publicaciones.",
        });
      }
    };
    void load();
    return () => controller.abort();
  }, [request, waitingForText, reloadKey]);

  useEffect(() => {
    if (page > lastPage) {
      setSearchParams((params) => updatePublicationSearchParams(params, { page: lastPage === 1 ? "" : String(lastPage) }), { replace: true });
    }
  }, [page, lastPage, setSearchParams]);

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
  const reload = () => setReloadKey((key) => key + 1);

  const runAction = async () => {
    if (!action || savingAction) return;
    setSavingAction(true);
    setActionError("");
    try {
      if (action.kind === "pause") await adminService.pauseProperty(action.property.id);
      else if (action.kind === "reactivate") await adminService.reactivateProperty(action.property.id);
      else await adminService.deleteProperty(action.property.id);
      const nextStatus = action.kind === "pause" ? "paused" : action.kind === "reactivate" ? "active" : "deleted";
      if ((filters.status !== "all" && filters.status !== nextStatus) || sort === "updated") reload();
      else setResult((previous) => previous && { ...previous, properties: previous.properties.map((property) => property.id === action.property.id ? { ...property, publicationStatus: nextStatus } : property) });
      setAction(null);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "No se pudo completar la operación.");
    } finally {
      setSavingAction(false);
    }
  };

  const selectAction = (property: AdminProperty, kind: AdminPublicationAction["kind"]) => {
    setActionError("");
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
    </div> : loading && properties.length === 0 ? <CardListSkeleton label="Cargando publicaciones..." count={3} /> : properties.length === 0 ? (
      <div className="publisher-empty-state"><p>No hay publicaciones que coincidan con la búsqueda.</p>{hasFilters && <Button variant="outline" onClick={clear}>Limpiar filtros</Button>}</div>
    ) : <div className="grid content-start gap-4">
      {properties.map((property) => {
        const detailPath = `/admin/properties/${property.id}`;
        const publisherName = property.publisher?.agencyName || [property.publisher?.firstName, property.publisher?.lastName].filter(Boolean).join(" ");
        return <ActivityCard
          key={property.id}
          className="admin-publication-card relative"
          heading="h3"
          icon={property.images[0] ? <img className="size-full object-cover" src={property.images[0]} alt="" loading="lazy" /> : <ImageIcon size={20} />}
          title={property.title}
          summary={<p className="mt-1 text-sm font-medium">{formatPrice(Number(property.price), property.currency)}</p>}
          status={<div className="flex flex-wrap gap-2 max-[420px]:basis-full">
            <span className={`publisher-operation-badge is-${property.operationType}`}>{OPERATION_TYPES[property.operationType]}</span>
            <span className={`publisher-status is-${property.publicationStatus}`}>{PUBLICATION_STATUSES[property.publicationStatus]}</span>
          </div>}
          actions={<>
            <Button asChild>
              <Link to={detailPath} state={publicationsState} aria-label={`Ver detalle de ${property.title}`} className="after:absolute after:inset-0 hover:filter-none">
                <ExternalLink aria-hidden="true" /> Ver detalle
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="relative z-10 ml-auto" aria-label={`Acciones para ${property.title}`} disabled={savingAction || loading}>
                  <MoreVertical aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild><Link to={detailPath} state={publicationsState}><Eye aria-hidden="true" /> Ver detalle</Link></DropdownMenuItem>
                {property.publicationStatus === "active" && <DropdownMenuItem onSelect={() => selectAction(property, "pause")}><Pause aria-hidden="true" /> Pausar</DropdownMenuItem>}
                {property.publicationStatus === "paused" && <DropdownMenuItem onSelect={() => selectAction(property, "reactivate")}><Play aria-hidden="true" /> Reactivar</DropdownMenuItem>}
                {property.publicationStatus !== "deleted" && <DropdownMenuItem variant="destructive" className="admin-destructive-action" onSelect={() => selectAction(property, "delete")}><Trash2 aria-hidden="true" /> Eliminar</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          </>}
        >
          <dl className="admin-card-details">
            <div><dt><UserRound size={14} aria-hidden="true" />Publicador</dt><dd>{publisherName || "No informado"}</dd></div>
            <div><dt><MapPin size={14} aria-hidden="true" />Ubicación</dt><dd>{publicationLocation(property)}</dd></div>
          </dl>
        </ActivityCard>;
      })}
    </div>}
    {!loading && !error && <PublicationPagination page={page} totalPages={pagination?.totalPages ?? 0} onPageChange={(page) => setSearchParams(updatePublicationSearchParams(searchParams, { page: page === 1 ? "" : String(page) }))} />}
    <AlertDialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !savingAction) setAction(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{action?.kind === "delete" ? "¿Eliminar publicación?" : action?.kind === "pause" ? "¿Pausar publicación?" : "¿Reactivar publicación?"}</AlertDialogTitle>
          <AlertDialogDescription>{action?.kind === "delete" ? `“${action.property.title}” se quitará del catálogo.` : action?.kind === "pause" ? `“${action.property.title}” dejará de aparecer en el catálogo hasta que se reactive.` : `“${action?.property.title ?? "La publicación"}” volverá a estar activa.`}</AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{actionError}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={savingAction}>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={savingAction} className={action?.kind === "delete" ? "admin-destructive-action bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""} onClick={(event) => { event.preventDefault(); void runAction(); }}>{savingAction ? "Procesando..." : "Confirmar"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
