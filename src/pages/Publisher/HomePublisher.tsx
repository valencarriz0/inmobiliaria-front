import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Pause,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";
import HeaderUser from "../../components/HeaderUser";
import ConsultationList from "../../components/ConsultationList";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import PublicationCard from "../../components/PublicationCard";
import SearchBarPublisher from "../../components/SearchBarPublisher";
import PaginationControls from "../../components/PaginationControls";
import { PublicationResultsBar } from "../../components/PublicationSearchControls";
import { usePublisherProperties } from "../../hooks/use-publisher-properties";
import { useLiveSearchText } from "../../hooks/use-live-search-text";
import { getPublisherMetrics, type PublisherMetrics } from "../../services/publisherMetricsService";
import { publisherPropertyService } from "../../services/publisherPropertyService";
import { consultationService } from "../../services/consultationService";
import { useNotificationRefresh } from "../../hooks/use-notification-refresh";
import type { PublisherFilters } from "../../lib/publisher-properties";
import { PUBLICATIONS_PAGE_SIZE, readPublicationCategory, readPublicationPage, updatePublicationSearchParams } from "../../lib/publication-search";
import type { PublisherProperty } from "../../types/publisher-property";
import GeneralStatisticsTab from "./GeneralStatisticsTab";
import { DropdownMenuItem } from "../../components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { FieldError } from "../../components/ui/field-error";
import { Button } from "../../components/ui/button";
import "./HomePublisher.css";

const publisherSortOptions = [
  ["recent", "Más recientes"], ["oldest", "Más antiguas"], ["price-desc", "Mayor precio"],
  ["price-asc", "Menor precio"], ["views", "Más vistas"], ["consultations", "Más consultas"],
] as const;

export default function PublisherDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = requestedTab === "consultations" || requestedTab === "stats" ? requestedTab : "listings";
  const consultationPropertyId = searchParams.get("propertyId") || undefined;
  const propertySort = publisherSortOptions.find(([value]) => value === searchParams.get("sort"))?.[0] ?? "recent";
  const applyText = useCallback((q: string) => {
    setSearchParams((params) => updatePublicationSearchParams(params, { q, page: "" }), { replace: true });
  }, [setSearchParams]);
  const searchText = useLiveSearchText(searchParams.get("q")?.trim().slice(0, 200) ?? "", applyText, activeTab === "listings");
  const requestedStatus = searchParams.get("status");
  const status = requestedStatus === "active" || requestedStatus === "paused" ? requestedStatus : "all";
  const operationType = readPublicationCategory(searchParams);
  const currentFilters = searchText.pending ? updatePublicationSearchParams(searchParams, { q: searchText.query, page: "" }) : searchParams;
  const page = readPublicationPage(searchParams);
  const appliedQuery = searchParams.get("q")?.trim().slice(0, 200) ?? "";
  const changePage = useCallback((nextPage: number, replace = false) => {
    setSearchParams((params) => updatePublicationSearchParams(params, { page: nextPage === 1 ? "" : String(nextPage) }), { replace });
  }, [setSearchParams]);
  const publicationsState = { publicationsSearch: currentFilters.toString() };
  const { data, loading, error, refresh } = usePublisherProperties(
    { q: appliedQuery, status, operationType: operationType || undefined, sort: propertySort, page, limit: PUBLICATIONS_PAGE_SIZE },
    changePage, activeTab === "listings",
  );
  const [metrics, setMetrics] = useState<PublisherMetrics | null>(null);
  const [metricsRevision, setMetricsRevision] = useState(0);
  const [metricsError, setMetricsError] = useState(false);
  const [newConsultationCount, setNewConsultationCount] = useState(0);
  const [unreadRevision, setUnreadRevision] = useState(0);
  const [actionProperty, setActionProperty] = useState<PublisherProperty | null>(null);
  const [action, setAction] = useState<"pause" | "delete" | null>(null);
  const [actionError, setActionError] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  useEffect(() => {
    if (activeTab !== "listings") return;
    const controller = new AbortController();
    const { signal } = controller;
    void getPublisherMetrics(undefined, { includeProperties: false }, signal).then((result) => {
      if (signal.aborted) return;
      setMetrics(result);
      setMetricsError(false);
    }).catch(() => {
      if (!signal.aborted) setMetricsError(true);
    });
    return () => controller.abort();
  }, [activeTab, metricsRevision]);

  const refreshUnread = useCallback(() => setUnreadRevision((value) => value + 1), []);
  useNotificationRefresh(refreshUnread, { enabled: activeTab !== "consultations", poll: true });

  useEffect(() => {
    if (activeTab === "consultations") return;
    const controller = new AbortController();
    const { signal } = controller;
    void consultationService.unreadCount(signal).then(({ unreadCount }) => {
      if (!signal.aborted) setNewConsultationCount(unreadCount);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [activeTab, unreadRevision]);

  const pageProperties = data?.properties ?? [];
  const total = data?.pagination.total ?? 0;
  const hasFilters = Boolean(appliedQuery || operationType || status !== "all");
  const allProperties = metrics && metrics.summary.activeProperties + metrics.summary.pausedProperties;
  const resultCount = `${total} ${total === 1 ? "publicación" : "publicaciones"}${hasFilters && allProperties !== null ? ` de ${allProperties}` : ""}`;
  const searchPublications = (filters: Omit<PublisherFilters, "query">) => setSearchParams(updatePublicationSearchParams(currentFilters, {
    status: filters.status === "all" ? "" : filters.status, operation: filters.operationType, page: "",
  }));
  const clearPublicationFilters = () => {
    searchText.reset();
    const next = updatePublicationSearchParams(searchParams, { q: "", status: "", operation: "", page: "", sort: "" });
    if (next.toString() !== searchParams.toString()) setSearchParams(next);
  };
  const selectTab = (tab: "listings" | "consultations" | "stats") => {
    setSearchParams(updatePublicationSearchParams(currentFilters, { tab: tab === "listings" ? "" : tab }), { replace: true });
  };

  const refreshPublications = () => {
    refresh();
    setMetricsRevision((value) => value + 1);
  };

  const runPropertyAction = async () => {
    if (!actionProperty || !action || savingAction) return;
    setSavingAction(true);
    setActionError("");
    try {
      if (action === "pause") await publisherPropertyService.pause(actionProperty.id);
      else await publisherPropertyService.remove(actionProperty.id);
      refreshPublications();
      setAction(null);
      setActionProperty(null);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "No se pudo completar la acción. Intentá nuevamente.");
    } finally {
      setSavingAction(false);
    }
  };

  const reactivateProperty = async (property: PublisherProperty) => {
    if (savingAction) return;
    setSavingAction(true);
    setActionError("");
    try {
      await publisherPropertyService.reactivate(property.id);
      refreshPublications();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "No se pudo reactivar la publicación.");
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="publisher-dashboard-page">
      <HeaderUser hidePublish={activeTab === "listings"} />
      <main className="page-content publisher-dashboard">
        {actionError && <p className="publisher-inline-error" role="alert">{actionError}</p>}

        <section aria-label="Gestión de publicaciones">
          <div className="publisher-tabs" role="tablist" aria-label="Secciones del panel">
            {([
              ["listings", "Mis publicaciones"],
              ["consultations", "Consultas"],
              ["stats", "Estadísticas"],
            ] as const).map(([tab, label]) => (
              <button
                className={`publisher-tab ${activeTab === tab ? "is-selected" : ""}`}
                id={`publisher-tab-${tab}`}
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                aria-controls="publisher-tabpanel"
                tabIndex={activeTab === tab ? 0 : -1}
                onClick={() => selectTab(tab)}
                onKeyDown={(event) => {
                  const tabs = ["listings", "consultations", "stats"] as const;
                  const currentIndex = tabs.indexOf(activeTab);
                  const nextIndex = event.key === "ArrowRight" ? (currentIndex + 1) % tabs.length : event.key === "ArrowLeft" ? (currentIndex - 1 + tabs.length) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
                  if (nextIndex !== -1) {
                    event.preventDefault();
                    selectTab(tabs[nextIndex]);
                    document.getElementById(`publisher-tab-${tabs[nextIndex]}`)?.focus();
                  }
                }}
              >
                {label}
                {tab === "consultations" && newConsultationCount > 0 && <span className="publisher-tab-count" aria-label={`${newConsultationCount} consultas nuevas`}>{newConsultationCount}</span>}
              </button>
            ))}
          </div>

          <div className="publisher-tabpanel" id="publisher-tabpanel" role="tabpanel" aria-labelledby={`publisher-tab-${activeTab}`}>
            {activeTab === "listings" && (
              <section className="publisher-listings-panel">
                <div className="publisher-panel-heading">
                  <div>
                    <h1>Mis publicaciones</h1>
                  </div>
                  <Button asChild size="lg">
                    <Link to="/newProperty"><Plus aria-hidden="true" /> Nueva publicación</Link>
                  </Button>
                </div>
                <SearchBarPublisher text={searchText.text} onTextChange={(value) => searchText.setText(value.slice(0, 200))} filters={{ status, operationType }} onChange={searchPublications} onClear={clearPublicationFilters} />
                {error && <div className="publisher-empty-state" role="alert"><p>{error}</p><Button variant="outline" onClick={refresh}>Reintentar</Button></div>}
                {metricsError && <p className="publisher-inline-error" role="alert">No se pudo cargar la publicación más vista.</p>}
                {!loading && !error && <PublicationResultsBar summary={resultCount} sort={propertySort} options={publisherSortOptions}
                  onSort={(sort) => setSearchParams(updatePublicationSearchParams(currentFilters, { sort: sort === "recent" ? "" : sort, page: "" }))} />}
                <div className="publisher-listing-list publisher-listing-grid">
                  {loading ? <CardListSkeleton label="Cargando publicaciones..." variant="listings" /> : error ? null : pageProperties.length ? pageProperties.map((property) => (
                    <PublicationCard
                      key={property.id}
                      property={property}
                      detailTo={`/detailPublisher/${property.id}`}
                      detailState={publicationsState}
                      activity={property.activity ?? undefined}
                      mostViewed={metrics?.mostViewed?.propertyId === property.id}
                      actionsDisabled={savingAction}
                      actions={<>
                        {property.publicationStatus === "active" ? (
                          <DropdownMenuItem onSelect={() => { setActionProperty(property); setAction("pause"); setActionError(""); }}>
                            <Pause /> Pausar
                          </DropdownMenuItem>
                        ) : !property.pausedByAdmin && (
                          <DropdownMenuItem onSelect={() => void reactivateProperty(property)}>
                            <Play /> Reactivar
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem asChild>
                          <Link to={`/editProperty/${property.id}`} state={publicationsState}><Pencil /> Editar</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onSelect={() => { setActionProperty(property); setAction("delete"); setActionError(""); }}>
                          <Trash2 /> Eliminar
                        </DropdownMenuItem>
                      </>}
                    >
                      {property.pausedByAdmin && <p className="text-xs text-muted-foreground">Solo un administrador puede reactivarla.</p>}
                    </PublicationCard>
                  )) : hasFilters ? <div className="publisher-empty-state"><p>No hay publicaciones que coincidan con los filtros.</p><Button variant="outline" onClick={clearPublicationFilters}>Limpiar filtros</Button></div>
                    : <p className="publisher-empty-state">Todavía no publicaste propiedades.</p>}
                </div>
                {data && <PaginationControls page={page} totalPages={data.pagination.totalPages} onPageChange={changePage} />}
              </section>
            )}

            {activeTab === "consultations" && (
              <section>
                <ConsultationList key={consultationPropertyId} publisher propertyId={consultationPropertyId}
                  onUnreadCountChange={setNewConsultationCount}
                  heading={({ propertyTitle, propertyUnreadCount, unreadCount }) => {
                    const visibleCount = (consultationPropertyId ? propertyUnreadCount : unreadCount) ?? 0;
                    return <div className="publisher-panel-heading">
                      <div className="min-w-0">
                        <h1>Consultas recibidas</h1>
                        <p className="wrap-anywhere">{consultationPropertyId
                          ? propertyTitle ?? "Publicación seleccionada"
                          : "Personas interesadas en tus propiedades"}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {visibleCount > 0 && <span className="publisher-new-count">{visibleCount} nuevas</span>}
                        {consultationPropertyId && (
                          <Button type="button" variant="outline" size="sm" onClick={() =>
                            setSearchParams((params) => updatePublicationSearchParams(params, { propertyId: undefined }))}>
                            Quitar filtro
                          </Button>
                        )}
                      </div>
                    </div>;
                  }}
                />
              </section>
            )}

            {activeTab === "stats" && (
              <GeneralStatisticsTab />
            )}
          </div>
        </section>

        <AlertDialog open={Boolean(action && actionProperty)} onOpenChange={(open) => {
          if (!open && !savingAction) {
            setAction(null);
            setActionProperty(null);
            setActionError("");
          }
        }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{action === "delete" ? "¿Eliminar propiedad?" : "¿Pausar propiedad?"}</AlertDialogTitle>
              <AlertDialogDescription>
                {action === "delete"
                  ? `“${actionProperty?.title ?? "Esta propiedad"}” dejará de aparecer en el catálogo y en tus publicaciones.`
                  : `“${actionProperty?.title ?? "Esta propiedad"}” dejará de aparecer en el catálogo mientras esté pausada. Podrás reactivarla desde el menú.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <FieldError>{actionError}</FieldError>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={savingAction}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant={action === "delete" ? "destructive" : "default"}
                disabled={savingAction}
                onClick={(event) => { event.preventDefault(); void runPropertyAction(); }}
              >
                {savingAction ? "Procesando..." : action === "delete" ? "Eliminar" : "Pausar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </div>
  );
}
